// engine.js — the pure rules of The Ninth Lantern: battle state, movement
// ranges with terrain costs and zones of control, damage forecasts,
// combat resolution with counters/crits/status, experience, objectives,
// and the ash-spirit AI. No DOM, no canvas: the browser shell animates
// what this module decides, and headless tests drive it directly.
import { BOARD_H, BOARD_W, CLASSES, ENEMIES, MAPS, ROSTER, SKILLS, TERRAIN } from './data.js';

export const key = (x, y) => `${x},${y}`;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;

export function terrainAt(state, x, y) {
  return TERRAIN[state.rows[y][x]];
}
export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}
export function living(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

// Build one unit from its class table. `growth` carries campaign levels:
// {level, xp, bonus:{hp,atk,def,spd}} earned on earlier maps.
function makeUnit(id, side, cls, x, y, growth = null) {
  const base = side === 'player' ? CLASSES[cls] : ENEMIES[cls];
  const g = growth || { level: 1, xp: 0, bonus: { hp: 0, atk: 0, def: 0, spd: 0 } };
  const maxHp = base.hp + g.bonus.hp;
  return {
    id, side, cls, x, y,
    name: side === 'player' ? base.keeper : base.name,
    className: base.name, weapon: base.weapon, color: base.color,
    hp: maxHp, maxHp,
    atk: base.atk + g.bonus.atk, def: base.def + g.bonus.def,
    spd: base.spd + g.bonus.spd, mov: base.mov,
    range: [...base.range], magic: base.magic, skill: base.skill,
    boss: !!base.boss, xpValue: base.xp || 0,
    level: g.level, xp: g.xp, bonus: { ...g.bonus },
    skillCd: 0, status: {}, acted: false, alive: true,
  };
}

// Fresh battle state for map `mapIndex`. `campaign` maps class -> growth.
export function createBattle(mapIndex, campaign = {}) {
  const map = MAPS[mapIndex];
  const units = [];
  map.players.forEach(([x, y], i) => {
    const cls = ROSTER[i];
    units.push(makeUnit(`p-${cls}`, 'player', cls, x, y, campaign[cls]));
  });
  map.enemies.forEach(([cls, x, y], i) => {
    units.push(makeUnit(`e-${i}-${cls}`, 'enemy', cls, x, y));
  });
  const gateRow = map.rows.findIndex((r) => r.includes('G'));
  return {
    mapIndex, map, rows: map.rows, units,
    turn: 1, phase: 'player', outcome: null, // null | 'won' | 'lost'
    gate: gateRow === -1 ? null : { x: map.rows[gateRow].indexOf('G'), y: gateRow },
    reinforcementsDone: false,
    log: [`${map.name} — ${map.objectiveText}`],
    stats: { kills: 0, damageDealt: 0, damageTaken: 0, heals: 0 },
  };
}

export function effectiveMov(unit) {
  return Math.max(1, unit.mov - (unit.status.slow ? 2 : 0));
}

// Weapon range from a tile: high stone extends ranged weapons by one.
export function rangeFrom(state, unit, x, y, skillId = null) {
  const skill = skillId ? SKILLS[skillId] : null;
  const [lo, hi] = skill && skill.range ? skill.range : unit.range;
  const bonus = hi >= 2 && terrainAt(state, x, y).key === 'high' ? 1 : 0;
  return [lo, hi + bonus];
}

function enterCost(state, unit, x, y) {
  const t = terrainAt(state, x, y);
  if (!Number.isFinite(t.cost)) return Infinity;
  let cost = t.cost;
  if (unit.cls === 'scout' && t.key === 'forest') cost = 1;
  if (unit.cls === 'wraith' && t.key === 'forest') cost = 1;
  // Zone of control: slipping past an enemy's guard costs an extra step.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = inBoard(x + dx, y + dy) ? unitAt(state, x + dx, y + dy) : null;
    if (n && n.side !== unit.side) { cost += 1; break; }
  }
  return cost;
}

// Dijkstra over the grid. Returns a Map key -> {x, y, cost, path:[{x,y}...]}.
// Enemies block passage; allies may be passed through but not stopped on.
export function reachableTiles(state, unit) {
  const budget = effectiveMov(unit);
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const step = enterCost(state, unit, nx, ny);
      if (!Number.isFinite(step)) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const seen = best.get(key(nx, ny));
      if (!seen || cost < seen.cost) {
        const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        best.set(key(nx, ny), node);
        queue.push(node);
      }
    }
  }
  // Cannot end on an ally's tile (the start tile is the unit's own).
  for (const [k, node] of best) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// Tiles a unit could strike from anywhere it can move to (threat overlay),
// and targets it can hit from one specific tile.
export function threatTiles(state, unit, skillId = null) {
  const out = new Set();
  for (const node of reachableTiles(state, unit).values()) {
    const [lo, hi] = rangeFrom(state, unit, node.x, node.y, skillId);
    for (let x = 0; x < BOARD_W; x++) for (let y = 0; y < BOARD_H; y++) {
      const d = Math.abs(x - node.x) + Math.abs(y - node.y);
      if (d >= lo && d <= hi) out.add(key(x, y));
    }
  }
  return out;
}

export function targetsFrom(state, unit, x, y, skillId = null) {
  const skill = skillId ? SKILLS[skillId] : null;
  const [lo, hi] = rangeFrom(state, unit, x, y, skillId);
  const wantSide = skill && skill.kind === 'heal' ? unit.side : (unit.side === 'player' ? 'enemy' : 'player');
  return state.units.filter((u) => {
    if (!u.alive || u.side !== wantSide || u.id === unit.id) return false;
    if (skill && skill.kind === 'heal' && u.hp >= u.maxHp) return false;
    const d = Math.abs(u.x - x) + Math.abs(u.y - y);
    return d >= lo && d <= hi;
  });
}

// One strike's numbers, before any dice: damage, hit %, crit %.
export function strikeNumbers(state, attacker, defender, fromX, fromY, skillId = null) {
  const skill = skillId ? SKILLS[skillId] : null;
  const ground = terrainAt(state, fromX, fromY);
  const cover = terrainAt(state, defender.x, defender.y);
  const power = attacker.atk + (skill && skill.kind === 'damage' ? skill.power : 0);
  const soaked = attacker.magic
    ? Math.floor((defender.def + cover.def) / 2)
    : defender.def + cover.def;
  const highBonus = attacker.range[1] >= 2 && ground.key === 'high' ? 1 : 0;
  const damage = Math.max(1, power + highBonus - soaked);
  let hit = 88 + (attacker.spd - defender.spd) * 2 - cover.avoid;
  if (attacker.range[1] >= 2 && ground.key === 'high') hit += 10;
  hit = Math.max(35, Math.min(100, hit));
  const crit = Math.max(0, Math.min(60,
    6 + (attacker.spd - defender.spd) * 2 + (skill && skill.critBonus ? skill.critBonus : 0)));
  return { damage, hit, crit, coverName: cover.avoid > 0 ? cover.name : null };
}

// Full forecast for the UI panel: the strike, the counter (if the defender
// survives and can reach back), and whether it kills.
export function forecast(state, attacker, defender, fromX, fromY, skillId = null) {
  const skill = skillId ? SKILLS[skillId] : null;
  if (skill && skill.kind === 'heal') {
    return { heal: Math.min(skill.power, defender.maxHp - defender.hp), counter: null, kills: false };
  }
  const strike = strikeNumbers(state, attacker, defender, fromX, fromY, skillId);
  const dist = Math.abs(defender.x - fromX) + Math.abs(defender.y - fromY);
  const [lo, hi] = rangeFrom(state, defender, defender.x, defender.y);
  let counter = null;
  if (dist >= lo && dist <= hi && defender.hp > strike.damage) {
    counter = strikeNumbers(state, defender, attacker, defender.x, defender.y);
    // The attacker is judged standing on its destination tile for cover.
    const cover = terrainAt(state, fromX, fromY);
    counter = { ...counter, hit: Math.max(35, Math.min(100, counter.hit - cover.avoid + terrainAt(state, attacker.x, attacker.y).avoid)) };
  }
  return { ...strike, counter, kills: strike.damage >= defender.hp, skill: skill ? skill.name : null };
}

function gainXp(state, unit, amount, events) {
  if (unit.side !== 'player' || !unit.alive) return;
  unit.xp += amount;
  while (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level += 1;
    unit.bonus.hp += 2; unit.maxHp += 2; unit.hp = Math.min(unit.maxHp, unit.hp + 2);
    unit.bonus.atk += 1; unit.atk += 1;
    if (unit.level % 2 === 0) { unit.bonus.spd += 1; unit.spd += 1; }
    else { unit.bonus.def += 1; unit.def += 1; }
    events.push({ type: 'levelup', unitId: unit.id, level: unit.level });
    state.log.push(`${unit.name} reaches level ${unit.level}!`);
  }
}

function applyDamage(state, source, target, amount, events, kind) {
  target.hp = Math.max(0, target.hp - amount);
  if (source && source.side === 'player') state.stats.damageDealt += amount;
  if (target.side === 'player') state.stats.damageTaken += amount;
  events.push({ type: kind, unitId: target.id, amount, hpAfter: target.hp, x: target.x, y: target.y });
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    events.push({ type: 'death', unitId: target.id, x: target.x, y: target.y });
    state.log.push(`${target.name} ${target.side === 'enemy' ? 'dissolves into ash' : 'falls — the lantern gutters'}!`);
    if (source && source.side === 'player' && target.side === 'enemy') {
      state.stats.kills += 1;
      gainXp(state, source, target.xpValue, events);
    }
  }
}

function applyStatus(state, target, status, events) {
  if (!status || !target.alive) return;
  target.status[status] = status === 'burn' ? 2 : status === 'poison' ? 3 : 1;
  events.push({ type: 'status', unitId: target.id, status, x: target.x, y: target.y });
}

// Resolve one attack (or heal) completely. The attacker is assumed to
// already stand on its destination tile. Returns animation events.
export function resolveAttack(state, attacker, defender, rng, skillId = null) {
  const events = [];
  const skill = skillId ? SKILLS[skillId] : null;
  if (skill) attacker.skillCd = skill.cooldown;
  events.push({ type: 'attack', unitId: attacker.id, targetId: defender.id,
    skill: skill ? skill.name : null, fromX: attacker.x, fromY: attacker.y, x: defender.x, y: defender.y });

  if (skill && skill.kind === 'heal') {
    const amount = Math.min(skill.power, defender.maxHp - defender.hp);
    defender.hp += amount;
    state.stats.heals += amount;
    events.push({ type: 'heal', unitId: defender.id, amount, hpAfter: defender.hp, x: defender.x, y: defender.y });
    state.log.push(`${attacker.name} mends ${defender.name} for ${amount}.`);
    gainXp(state, attacker, 30, events);
    return events;
  }

  const strike = (att, def, sk, isCounter) => {
    const nums = strikeNumbers(state, att, def, att.x, att.y, sk);
    if (!rng.chance(nums.hit / 100)) {
      events.push({ type: 'miss', unitId: def.id, x: def.x, y: def.y, counter: isCounter });
      state.log.push(`${att.name} strikes at ${def.name} — missed${nums.coverName ? ` (cover: ${nums.coverName})` : ''}!`);
      return;
    }
    const crit = rng.chance(nums.crit / 100);
    const amount = crit ? Math.round(nums.damage * 1.6) : nums.damage;
    state.log.push(`${att.name} hits ${def.name} for ${amount}${crit ? ' — CRITICAL!' : ''}.`);
    applyDamage(state, att, def, amount, events, crit ? 'crit' : 'hit');
    if (sk && SKILLS[sk].status) applyStatus(state, def, SKILLS[sk].status, events);
    if (sk && SKILLS[sk].aoe === 'cross') {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const splash = inBoard(def.x + dx, def.y + dy) ? unitAt(state, def.x + dx, def.y + dy) : null;
        if (splash && splash.side !== att.side) {
          state.log.push(`Flames splash onto ${splash.name}.`);
          applyDamage(state, att, splash, Math.max(1, Math.round(amount / 2)), events, 'splash');
          if (SKILLS[sk].status) applyStatus(state, splash, SKILLS[sk].status, events);
        }
      }
    }
  };

  strike(attacker, defender, skillId, false);
  if (defender.alive) {
    const dist = manhattan(attacker, defender);
    const [lo, hi] = rangeFrom(state, defender, defender.x, defender.y);
    if (dist >= lo && dist <= hi) {
      events.push({ type: 'counter', unitId: defender.id, targetId: attacker.id, x: attacker.x, y: attacker.y });
      strike(defender, attacker, null, true);
    }
  }
  if (attacker.side === 'player') gainXp(state, attacker, defender.alive ? 18 : 0, events);
  checkOutcome(state);
  return events;
}

// End one unit's activation: gate seizure and outcome checks live here.
export function endUnitAction(state, unit) {
  unit.acted = true;
  if (state.map.objective === 'seize' && unit.side === 'player' && state.gate
      && unit.x === state.gate.x && unit.y === state.gate.y && !state.outcome) {
    state.outcome = 'won';
    state.log.push(`${unit.name} seizes the Ninth Gate — it flares gold!`);
  }
  checkOutcome(state);
}

export function checkOutcome(state) {
  if (state.outcome) return state.outcome;
  const players = living(state, 'player');
  const enemies = living(state, 'enemy');
  const warden = state.units.find((u) => u.cls === 'warden');
  if (!warden.alive || players.length === 0) {
    state.outcome = 'lost';
    state.log.push('The ninth lantern goes out…');
  } else if (state.map.objective === 'boss' && !enemies.some((u) => u.boss)) {
    state.outcome = 'won';
    state.log.push('Vesskar crumbles. Eight lanterns relight themselves.');
  } else if (enemies.length === 0) {
    state.outcome = 'won';
    state.log.push('The isle is quiet. The lanterns burn steady.');
  }
  return state.outcome;
}

// Start-of-phase upkeep for one side: shrine healing, status ticks,
// cooldowns, fresh activations. Returns events for animation/log.
export function beginPhase(state, side) {
  const events = [];
  state.phase = side;
  for (const unit of living(state, side)) {
    unit.acted = false;
    if (unit.skillCd > 0) unit.skillCd -= 1;
    if (terrainAt(state, unit.x, unit.y).key === 'shrine' && unit.hp < unit.maxHp) {
      const amount = Math.min(6, unit.maxHp - unit.hp);
      unit.hp += amount;
      events.push({ type: 'heal', unitId: unit.id, amount, x: unit.x, y: unit.y, shrine: true });
      state.log.push(`The shrine mends ${unit.name} for ${amount}.`);
    }
    for (const [status, perTurn] of [['burn', 3], ['poison', 2]]) {
      if (unit.status[status]) {
        state.log.push(`${unit.name} suffers ${perTurn} from ${status}.`);
        applyDamage(state, null, unit, perTurn, events, status);
        unit.status[status] -= 1;
        if (unit.status[status] <= 0) delete unit.status[status];
      }
    }
    if (unit.status.slow) {
      unit.status.slow -= 1;
      if (unit.status.slow <= 0) delete unit.status.slow;
    }
  }
  checkOutcome(state);
  return events;
}

// Reinforcements arrive at the start of the enemy phase on their turn.
export function maybeReinforcements(state) {
  const spec = state.map.reinforcements;
  if (!spec || state.reinforcementsDone || state.turn < spec.turn) return [];
  state.reinforcementsDone = true;
  const events = [];
  spec.list.forEach(([cls, x, y], i) => {
    if (unitAt(state, x, y)) return;
    const unit = makeUnit(`e-r${i}-${cls}`, 'enemy', cls, x, y);
    state.units.push(unit);
    events.push({ type: 'reinforce', unitId: unit.id, x, y });
  });
  if (events.length) state.log.push('More ash drifts in from the east!');
  return events;
}

// ---- Ash-spirit AI -----------------------------------------------------
// Score one (destination, target) option the way a decent tactician would:
// expected damage, a fat bonus for a kill (and for felling Mira), terrain
// cover, minus the danger of standing in keeper threat range afterwards.
function dangerAt(state, unit, x, y) {
  let danger = 0;
  for (const foe of living(state, unit.side === 'player' ? 'enemy' : 'player')) {
    if (foe.acted && foe.side === 'player') continue;
    const reach = effectiveMov(foe) + foe.range[1];
    if (Math.abs(foe.x - x) + Math.abs(foe.y - y) <= reach) {
      danger += Math.max(1, foe.atk - unit.def) * 0.8;
    }
  }
  return danger;
}

export function scoreOption(state, unit, dest, target, skillId = null) {
  const nums = strikeNumbers(state, unit, target, dest.x, dest.y, skillId);
  const expected = nums.damage * (nums.hit / 100) * (1 + 0.6 * (nums.crit / 100));
  let score = expected * 2;
  if (nums.damage >= target.hp) score += 26;                 // secure the kill
  if (target.cls === 'warden') score += 4;                  // hunt the captain
  if (target.cls === 'mender') score += 3;                   // silence the healer
  score += terrainAt(state, dest.x, dest.y).avoid * 0.12;    // prefer cover
  if (terrainAt(state, dest.x, dest.y).key === 'shrine') score += 3;
  const dist = Math.abs(target.x - dest.x) + Math.abs(target.y - dest.y);
  const [lo, hi] = rangeFrom(state, target, target.x, target.y);
  if (dist >= lo && dist <= hi) {                            // counter risk
    const counter = strikeNumbers(state, target, unit, target.x, target.y);
    score -= counter.damage * (counter.hit / 100) * 0.9;
    if (counter.damage >= unit.hp) score -= 30;
  }
  score -= dangerAt(state, unit, dest.x, dest.y);
  return score;
}

// Plan (but do not apply) one enemy activation. Returns
// {unit, path, dest, target, skill} — target null means advance/wait.
export function planEnemy(state, unit) {
  const tiles = reachableTiles(state, unit);
  let best = null;
  const skillReady = unit.skill && unit.skillCd === 0 ? unit.skill : null;
  for (const dest of tiles.values()) {
    for (const skillId of [null, skillReady]) {
      if (skillId === undefined) continue;
      for (const target of targetsFrom(state, unit, dest.x, dest.y, skillId)) {
        const score = scoreOption(state, unit, dest, target, skillId) + (skillId ? 2 : 0);
        if (!best || score > best.score) best = { unit, dest, target, skill: skillId, score };
      }
    }
  }
  if (best && best.score > -6) return best;
  // Nobody in reach: advance toward the nearest keeper, preferring cover
  // and stopping at the edge of their threat rather than inside it.
  const foes = living(state, 'player');
  if (!foes.length) return { unit, dest: tiles.get(key(unit.x, unit.y)), target: null, skill: null, score: 0 };
  let bestAdvance = null;
  for (const dest of tiles.values()) {
    const nearest = Math.min(...foes.map((f) => Math.abs(f.x - dest.x) + Math.abs(f.y - dest.y)));
    const score = -nearest * 3 + terrainAt(state, dest.x, dest.y).avoid * 0.1
      - dangerAt(state, unit, dest.x, dest.y) * 0.6;
    if (!bestAdvance || score > bestAdvance.score) {
      bestAdvance = { unit, dest, target: null, skill: null, score };
    }
  }
  return bestAdvance;
}

// Apply a planned enemy activation; returns events (move first).
export function applyPlan(state, plan, rng) {
  const events = [];
  const { unit, dest, target, skill } = plan;
  if (dest && (dest.x !== unit.x || dest.y !== unit.y)) {
    events.push({ type: 'move', unitId: unit.id, path: dest.path, x: dest.x, y: dest.y });
    unit.x = dest.x; unit.y = dest.y;
  }
  if (target && target.alive && !state.outcome) {
    events.push(...resolveAttack(state, unit, target, rng, skill));
  }
  endUnitAction(state, unit);
  return events;
}

// Growth snapshot to carry into the next map (levels and bonuses persist,
// wounds do not — the keepers rest between isles).
export function campaignGrowth(state) {
  const out = {};
  for (const unit of state.units.filter((u) => u.side === 'player')) {
    out[unit.cls] = { level: unit.level, xp: unit.xp, bonus: { ...unit.bonus } };
  }
  return out;
}
