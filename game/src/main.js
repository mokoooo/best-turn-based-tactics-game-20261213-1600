// main.js — the shell of The Ninth Lantern: screen flow (title, battle,
// map-clear, victory, defeat), mouse/keyboard input, selection and menu
// state, animation playback of engine events, the enemy phase, campaign
// progression, and ?seed= / ?scene= staging for screenshots. All rules
// live in engine.js; all drawing lives in art.js and panels.js.
import { BOARD_H, BOARD_W, ENEMIES, MAPS, SKILLS, TERRAIN } from './data.js';
import { applyPlan, beginPhase, campaignGrowth, checkOutcome, createBattle,
  endUnitAction, forecast, key, living, manhattan, maybeReinforcements,
  planEnemy, rangeFrom, reachableTiles, resolveAttack, targetsFrom,
  terrainAt, threatTiles, unitAt } from './engine.js';
import { BOARD_X, BOARD_Y, TILE, drawBanner, drawBoard, drawEffects,
  drawOverlays, drawSky, drawUnit, tileAtPixel, tileCenter } from './art.js';
import { drawBottomBar, drawEndScreen, drawHelp, drawPanel, drawTitle,
  drawTopBar } from './panels.js';
import { LanternAudio } from './audio.js';
import { Rng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const SEED = params.get('seed') || 'ninth-lantern';
const SCENE = params.get('scene') || '';
const audio = new LanternAudio();
const fxRng = new Rng(`${SEED}:fx`);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const game = {
  screen: 'title', // title | battle | end
  endKind: null, // cleared | victory | defeat
  helpOpen: false,
  state: createBattle(0),
  rng: new Rng(`${SEED}:map0`),
  mode: 'idle', // idle | selected | menu | target | forecast
  selected: null,
  inspected: null,
  moveTiles: null,
  attackTiles: null,
  threat: null,
  preMove: null,
  targetKind: null, // 'attack' | 'skill'
  forecastInfo: null,
  cursor: { x: 1, y: 3 },
  mouse: null,
  hoverTile: null,
  busy: false,
  banner: null,
  animMove: null,
  lunges: new Map(),
  flashes: new Map(),
  dying: new Map(),
  floaters: [],
  particles: [],
  projectiles: [],
  campaign: {}, // class -> growth carried between maps
  campaignAtMapStart: {},
  campaignStats: { turns: 0, kills: 0, damageDealt: 0, damageTaken: 0, heals: 0 },
  statsCounted: false,
  keepOverlays: false,
  clock: 0,
};

function announce(text) {
  statusEl.textContent = text;
}

// ---- Battle setup ---------------------------------------------------------
function startMap(mapIndex, growth) {
  game.state = createBattle(mapIndex, growth);
  game.rng = new Rng(`${SEED}:map${mapIndex}:${game.campaignStats.turns}`);
  game.campaignAtMapStart = JSON.parse(JSON.stringify(growth));
  game.screen = 'battle';
  game.endKind = null;
  game.mode = 'idle';
  game.selected = null;
  game.inspected = null;
  game.moveTiles = null;
  game.attackTiles = null;
  game.threat = null;
  game.forecastInfo = null;
  game.statsCounted = false;
  game.busy = false;
  const warden = game.state.units.find((u) => u.cls === 'warden');
  game.cursor = { x: warden.x, y: warden.y };
  announce(`${game.state.map.name}. ${game.state.map.objectiveText}`);
}

function startCampaign() {
  game.campaign = {};
  game.campaignStats = { turns: 0, kills: 0, damageDealt: 0, damageTaken: 0, heals: 0 };
  startMap(0, {});
  showBanner('Player Phase', `${game.state.map.name} — rout the ash spirits`, false);
  audio.horn(false);
}

function finishMap() {
  const { state } = game;
  if (!game.statsCounted) {
    game.statsCounted = true;
    game.campaignStats.turns += state.turn;
    game.campaignStats.kills += state.stats.kills;
    game.campaignStats.damageDealt += state.stats.damageDealt;
    game.campaignStats.damageTaken += state.stats.damageTaken;
    game.campaignStats.heals += state.stats.heals;
  }
  game.endKind = state.outcome === 'lost' ? 'defeat'
    : state.mapIndex >= MAPS.length - 1 ? 'victory' : 'cleared';
  game.screen = 'end';
  if (game.endKind === 'defeat') audio.defeat(); else audio.victory();
  announce(game.endKind === 'victory' ? 'All nine lanterns burn. You win!'
    : game.endKind === 'cleared' ? 'Isle relit.' : 'The ninth lantern dies.');
}

async function checkBattleEnd() {
  checkOutcome(game.state);
  if (!game.state.outcome) return false;
  game.busy = true;
  await sleep(850);
  finishMap();
  game.busy = false;
  return true;
}

// ---- Selection and overlays ----------------------------------------------
function attackRing(unit, x, y) {
  const [lo, hi] = rangeFrom(game.state, unit, x, y);
  const ring = new Set();
  for (let tx = 0; tx < BOARD_W; tx++) for (let ty = 0; ty < BOARD_H; ty++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= lo && d <= hi) ring.add(key(tx, ty));
  }
  return ring;
}

function selectUnit(unit) {
  game.selected = unit;
  game.inspected = null;
  game.mode = 'selected';
  game.preMove = { x: unit.x, y: unit.y };
  game.moveTiles = reachableTiles(game.state, unit);
  game.attackTiles = attackRing(unit, unit.x, unit.y);
  game.threat = null;
  game.forecastInfo = null;
  game.cursor = { x: unit.x, y: unit.y };
  audio.select();
  announce(`${unit.name} the ${unit.className} selected. Move ${unit.mov}, range ${unit.range.join('-')}.`);
}

function clearSelection() {
  game.selected = null;
  game.mode = 'idle';
  game.moveTiles = null;
  game.attackTiles = null;
  game.forecastInfo = null;
  game.preMove = null;
  game.keepOverlays = false;
}

function inspectEnemy(unit) {
  game.inspected = unit;
  game.selected = null;
  game.mode = 'idle';
  game.moveTiles = null;
  game.attackTiles = null;
  game.threat = threatTiles(game.state, unit);
  audio.select();
  announce(`${unit.name}: HP ${unit.hp}. Red tiles are its threat range.`);
}

// ---- Animation playback ----------------------------------------------------
function showBanner(text, sub, enemy) {
  game.banner = { text, sub, enemy, t0: game.clock, dur: 1.5 };
}

function spawnParticles(x, y, color, count = 14, speed = 90) {
  for (let i = 0; i < count; i++) {
    const ang = fxRng.next() * Math.PI * 2;
    const v = speed * (0.35 + fxRng.next() * 0.85);
    game.particles.push({
      x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 46,
      r: 1.8 + fxRng.next() * 2.6, life: 0.65 + fxRng.next() * 0.4, color,
    });
  }
}

function spawnFloater(x, y, text, color, big = false) {
  game.floaters.push({ x, y, text, color, big, life: 1.15, vy: -42 });
}

async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  game.animMove = { unitId: unit.id, path, t0: game.clock, dur: Math.max(0.22, (path.length - 1) * 0.15) };
  audio.move();
  await sleep(game.animMove.dur * 1000);
  game.animMove = null;
}

async function playEvents(events) {
  const byId = (id) => game.state.units.find((u) => u.id === id);
  for (const ev of events) {
    const unit = ev.unitId ? byId(ev.unitId) : null;
    const center = ev.x !== undefined ? tileCenter(ev.x, ev.y) : null;
    if (ev.type === 'move' && unit) {
      await animateMove(unit, ev.path);
    } else if (ev.type === 'attack' || ev.type === 'counter') {
      const target = byId(ev.targetId);
      if (!unit || !target) continue;
      const from = tileCenter(unit.x, unit.y);
      const to = tileCenter(target.x, target.y);
      const dist = manhattan(unit, target);
      if (dist > 1 || unit.magic) {
        const kind = unit.cls === 'archer' ? 'arrow' : 'bolt';
        game.projectiles.push({ x1: from.px, y1: from.py - 26, x2: to.px, y2: to.py - 18, k: 0, kind });
        if (kind === 'arrow') audio.bow(); else audio.magic();
        await sleep(300);
        game.projectiles = [];
      } else {
        game.lunges.set(unit.id, target.x >= unit.x ? 1 : -1);
        audio.slash();
        await sleep(190);
        game.lunges.delete(unit.id);
      }
    } else if (ev.type === 'hit' || ev.type === 'crit' || ev.type === 'splash') {
      game.flashes.set(ev.unitId, 1);
      if (ev.type === 'crit') audio.crit(); else audio.hit();
      spawnFloater(center.px, center.py - 52, `${ev.amount}${ev.type === 'crit' ? '!' : ''}`,
        ev.type === 'crit' ? '#ffd24d' : '#ff8a6a', ev.type === 'crit');
      spawnParticles(center.px, center.py - 16, ev.type === 'crit' ? '#ffd24d' : '#ff9a5c', ev.type === 'crit' ? 22 : 13);
      await sleep(ev.type === 'splash' ? 160 : 300);
    } else if (ev.type === 'miss') {
      audio.miss();
      spawnFloater(center.px, center.py - 52, 'MISS', '#cfe0ff');
      await sleep(300);
    } else if (ev.type === 'heal') {
      audio.heal();
      spawnFloater(center.px, center.py - 52, `+${ev.amount}`, '#bfe8a8');
      spawnParticles(center.px, center.py - 18, '#bfe8a8', 12, 55);
      await sleep(320);
    } else if (ev.type === 'status') {
      spawnFloater(center.px, center.py - 66, ev.status.toUpperCase(),
        ev.status === 'burn' ? '#ef7d3c' : ev.status === 'poison' ? '#9bc53d' : '#7fc8bc');
      await sleep(200);
    } else if (ev.type === 'death' && unit) {
      audio.death();
      game.dying.set(unit.id, { unit: { ...unit, alive: true, hp: 0 }, alpha: 1 });
      spawnParticles(center.px, center.py - 16, unit.side === 'enemy' ? '#9a8f7d' : '#ffd97a', 26, 110);
      spawnFloater(center.px, center.py - 70, unit.side === 'enemy' ? 'ASH!' : 'FALLEN', '#fff3d8', true);
      await sleep(420);
    } else if (ev.type === 'levelup' && unit) {
      const c = tileCenter(unit.x, unit.y);
      spawnFloater(c.px, c.py - 72, `LEVEL ${ev.level}!`, '#ffd24d', true);
      spawnParticles(c.px, c.py - 20, '#ffd24d', 24, 80);
      audio.confirm();
      await sleep(420);
    } else if (ev.type === 'reinforce') {
      spawnParticles(center.px, center.py - 14, '#c94f4f', 18, 90);
      spawnFloater(center.px, center.py - 56, 'ASH DRIFTS IN', '#ff9a7a');
      await sleep(300);
    } else if (ev.type === 'burn' || ev.type === 'poison') {
      spawnFloater(center.px, center.py - 52, `-${ev.amount}`, ev.type === 'burn' ? '#ef7d3c' : '#9bc53d');
      spawnParticles(center.px, center.py - 14, ev.type === 'burn' ? '#ef7d3c' : '#9bc53d', 9, 60);
      await sleep(260);
    }
  }
}

// ---- Player actions ---------------------------------------------------------
async function moveSelectedTo(node) {
  const unit = game.selected;
  game.busy = true;
  const path = node.path;
  unit.x = node.x;
  unit.y = node.y;
  await animateMove(unit, path);
  game.busy = false;
  game.mode = 'menu';
  game.moveTiles = null;
  game.attackTiles = attackRing(unit, unit.x, unit.y);
  announce(`${unit.name} moved. Choose an order.`);
}

function menuItems() {
  const unit = game.selected;
  const items = [];
  const foes = targetsFrom(game.state, unit, unit.x, unit.y);
  items.push({
    id: 'menu-attack', label: '⚔  Attack',
    sub: foes.length ? `${foes.length} foe${foes.length > 1 ? 's' : ''} in range — preview first` : 'no foe in weapon range',
    enabled: foes.length > 0, primary: foes.length > 0,
  });
  if (unit.skill) {
    const skill = SKILLS[unit.skill];
    const ready = unit.skillCd === 0;
    const targets = ready ? targetsFrom(game.state, unit, unit.x, unit.y, unit.skill) : [];
    items.push({
      id: 'menu-skill',
      label: skill.kind === 'heal' ? `✦  Heal — ${skill.name}` : `✦  Skill — ${skill.name}`,
      sub: !ready ? `ready in ${unit.skillCd} turn${unit.skillCd > 1 ? 's' : ''}`
        : targets.length ? skill.desc : 'no valid target in range',
      enabled: ready && targets.length > 0,
    });
  }
  items.push({ id: 'menu-wait', label: '◷  Wait', sub: 'end this keeper\u2019s turn here', enabled: true });
  items.push({ id: 'menu-undo', label: '↩  Undo Move', sub: 'back to the blue tiles', enabled: true });
  return items;
}

function openTargeting(kind) {
  const unit = game.selected;
  game.targetKind = kind;
  const skillId = kind === 'skill' ? unit.skill : null;
  const targets = targetsFrom(game.state, unit, unit.x, unit.y, skillId);
  if (targets.length === 1) {
    openForecast(targets[0]);
    return;
  }
  game.mode = 'target';
  game.attackTiles = new Set(targets.map((t) => key(t.x, t.y)));
  announce(kind === 'skill' && SKILLS[unit.skill].kind === 'heal'
    ? 'Choose an ally to mend.' : 'Choose a target — the forecast comes first.');
}

function openForecast(defender) {
  const unit = game.selected;
  const skillId = game.targetKind === 'skill' ? unit.skill : null;
  game.mode = 'forecast';
  game.forecastInfo = {
    attacker: unit, defender,
    fc: forecast(game.state, unit, defender, unit.x, unit.y, skillId),
    skillName: skillId ? SKILLS[skillId].name : null,
    skillId,
  };
  audio.select();
}

async function confirmAttack() {
  const { attacker, defender, skillId } = game.forecastInfo;
  game.forecastInfo = null;
  game.busy = true;
  const events = resolveAttack(game.state, attacker, defender, game.rng, skillId);
  await playEvents(events);
  endUnitAction(game.state, attacker);
  clearSelection();
  game.busy = false;
  if (await checkBattleEnd()) return;
  await maybeAutoEndTurn();
}

async function waitSelected() {
  const unit = game.selected;
  endUnitAction(game.state, unit);
  audio.confirm();
  clearSelection();
  if (await checkBattleEnd()) return;
  await maybeAutoEndTurn();
}

function undoMove() {
  const unit = game.selected;
  unit.x = game.preMove.x;
  unit.y = game.preMove.y;
  audio.cancel();
  selectUnit(unit);
}

async function maybeAutoEndTurn() {
  const remaining = living(game.state, 'player').filter((u) => !u.acted);
  if (remaining.length === 0 && !game.state.outcome) {
    await sleep(350);
    await endPlayerTurn();
  } else if (remaining.length > 0) {
    game.cursor = { x: remaining[0].x, y: remaining[0].y };
    announce(`${remaining.length} keeper${remaining.length > 1 ? 's' : ''} still to act.`);
  }
}

async function endPlayerTurn() {
  if (game.busy || game.state.phase !== 'player' || game.state.outcome) return;
  clearSelection();
  game.inspected = null;
  game.threat = null;
  game.busy = true;
  // Enemy phase: upkeep, reinforcements, then each spirit in turn order.
  let events = beginPhase(game.state, 'enemy');
  showBanner('Enemy Phase', 'the ash spirits move', true);
  audio.horn(true);
  await sleep(1050);
  await playEvents(events);
  if (await checkBattleEnd()) { game.busy = false; return; }
  events = maybeReinforcements(game.state);
  await playEvents(events);
  for (const enemy of living(game.state, 'enemy')) {
    if (game.state.outcome) break;
    if (!enemy.alive || enemy.acted) continue;
    game.cursor = { x: enemy.x, y: enemy.y };
    const plan = planEnemy(game.state, enemy);
    const evs = applyPlan(game.state, plan, game.rng);
    await playEvents(evs);
    await sleep(130);
  }
  if (await checkBattleEnd()) { game.busy = false; return; }
  game.state.turn += 1;
  events = beginPhase(game.state, 'player');
  showBanner('Player Phase', `turn ${game.state.turn} — the lanterns hold`, false);
  audio.horn(false);
  await sleep(950);
  await playEvents(events);
  game.busy = false;
  if (await checkBattleEnd()) return;
  const first = living(game.state, 'player').find((u) => !u.acted);
  if (first) game.cursor = { x: first.x, y: first.y };
  announce(`Turn ${game.state.turn}. Your move.`);
}

// ---- Input ------------------------------------------------------------------
function handleBoardClick(tile) {
  const { state } = game;
  if (game.screen !== 'battle' || game.busy || game.helpOpen) return;
  if (state.phase !== 'player' || state.outcome) return;
  game.cursor = tile;
  const clicked = unitAt(state, tile.x, tile.y);
  if (game.mode === 'selected') {
    const unit = game.selected;
    if (clicked && clicked.side === 'enemy'
        && targetsFrom(state, unit, unit.x, unit.y).includes(clicked)) {
      game.targetKind = 'attack';
      openForecast(clicked);
      return;
    }
    if (clicked && clicked.side === 'player' && !clicked.acted && clicked.id !== unit.id) {
      selectUnit(clicked);
      return;
    }
    const node = game.moveTiles.get(key(tile.x, tile.y));
    if (node) { moveSelectedTo(node); return; }
    if (clicked && clicked.side === 'enemy') { inspectEnemy(clicked); return; }
    clearSelection();
    return;
  }
  if (game.mode === 'target') {
    const unit = game.selected;
    const skillId = game.targetKind === 'skill' ? unit.skill : null;
    const targets = targetsFrom(state, unit, unit.x, unit.y, skillId);
    if (clicked && targets.includes(clicked)) { openForecast(clicked); return; }
    game.mode = 'menu';
    game.attackTiles = attackRing(unit, unit.x, unit.y);
    return;
  }
  if (game.mode === 'forecast') {
    if (clicked && game.forecastInfo && clicked.id === game.forecastInfo.defender.id) confirmAttack();
    return;
  }
  if (game.mode === 'menu') return;
  // Idle.
  if (clicked && clicked.side === 'player' && !clicked.acted) selectUnit(clicked);
  else if (clicked && clicked.side === 'enemy') inspectEnemy(clicked);
  else { game.inspected = null; game.threat = null; }
}

function handleButton(id) {
  audio.ensure();
  if (id === 'mute') { audio.toggleMute(); return; }
  if (id === 'help') { game.helpOpen = true; audio.select(); return; }
  if (id === 'close-help') { game.helpOpen = false; audio.cancel(); return; }
  if (game.helpOpen) return;
  if (id === 'start' || id === 'play-again') { startCampaign(); return; }
  if (id === 'to-title') {
    game.screen = 'title';
    game.state = createBattle(0);
    game.mode = 'idle';
    clearSelection();
    return;
  }
  if (id === 'next-map') {
    game.campaign = campaignGrowth(game.state);
    startMap(game.state.mapIndex + 1, game.campaign);
    showBanner('Player Phase', game.state.map.name, false);
    audio.horn(false);
    return;
  }
  if (id === 'retry-map') {
    startMap(game.state.mapIndex, game.campaignAtMapStart);
    showBanner('Player Phase', game.state.map.name, false);
    audio.horn(false);
    return;
  }
  if (game.screen !== 'battle' || game.busy) return;
  if (id === 'end-turn') { endPlayerTurn(); return; }
  if (id === 'menu-attack') openTargeting('attack');
  else if (id === 'menu-skill') openTargeting('skill');
  else if (id === 'menu-wait') waitSelected();
  else if (id === 'menu-undo') undoMove();
  else if (id === 'confirm-attack') confirmAttack();
  else if (id === 'cancel-attack') {
    game.forecastInfo = null;
    game.mode = 'menu';
    game.attackTiles = attackRing(game.selected, game.selected.x, game.selected.y);
    audio.cancel();
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  game.mouse = canvasPos(event);
  game.hoverTile = tileAtPixel(game.mouse.x, game.mouse.y);
});
canvas.addEventListener('pointerdown', (event) => {
  audio.ensure();
  const pos = canvasPos(event);
  game.mouse = pos;
  const buttons = game.view ? game.view.buttons : [];
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  const tile = tileAtPixel(pos.x, pos.y);
  if (tile) handleBoardClick(tile);
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) event.preventDefault();
  audio.ensure();
  if (k === 'm') { handleButton('mute'); return; }
  if (k === 'h') { game.helpOpen = !game.helpOpen; return; }
  if (game.helpOpen) {
    if (k === 'escape' || k === 'enter') game.helpOpen = false;
    return;
  }
  if (game.screen === 'title') {
    if (k === 'enter' || k === ' ') startCampaign();
    return;
  }
  if (game.screen === 'end') {
    if (k === 'enter') {
      handleButton(game.endKind === 'cleared' ? 'next-map'
        : game.endKind === 'victory' ? 'play-again' : 'retry-map');
    }
    return;
  }
  if (game.busy) return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    const [dx, dy] = moves[k];
    game.cursor = {
      x: Math.max(0, Math.min(BOARD_W - 1, game.cursor.x + dx)),
      y: Math.max(0, Math.min(BOARD_H - 1, game.cursor.y + dy)),
    };
    game.hoverTile = game.cursor;
    return;
  }
  if (k === 'enter' || k === ' ') {
    if (game.mode === 'forecast') confirmAttack();
    else handleBoardClick(game.cursor);
    return;
  }
  if (k === 'escape') {
    if (game.mode === 'forecast') handleButton('cancel-attack');
    else if (game.mode === 'target') {
      game.mode = 'menu';
      game.attackTiles = attackRing(game.selected, game.selected.x, game.selected.y);
    } else if (game.mode === 'menu') undoMove();
    else if (game.mode === 'selected') clearSelection();
    else { game.inspected = null; game.threat = null; }
    return;
  }
  if (k === 'e') { endPlayerTurn(); return; }
  if (k === 'tab') {
    event.preventDefault();
    const ready = living(game.state, 'player').filter((u) => !u.acted);
    if (!ready.length) return;
    const idx = game.selected ? ready.findIndex((u) => u.id === game.selected.id) : -1;
    selectUnit(ready[(idx + 1) % ready.length]);
    return;
  }
  if (game.mode === 'menu' && ['1', '2', '3', '4'].includes(k)) {
    const item = menuItems()[Number(k) - 1];
    if (item && item.enabled) handleButton(item.id);
  }
});

// ---- Screenshot staging -----------------------------------------------------
// ?scene= builds a deterministic mid-game tableau for the dossier shots.
// Normal play never touches this; the live-play test covers the real flow.
function stageScene(scene) {
  const place = (id, x, y, hp, status = null) => {
    const u = game.state.units.find((v) => v.id === id);
    if (!u) return null;
    u.x = x; u.y = y;
    if (hp !== undefined) u.hp = hp;
    if (status) u.status = status;
    return u;
  };
  if (scene === 'cover') {
    game.screen = 'title';
    game.state = createBattle(0);
  } else if (scene === 'battle') {
    startMap(0, {});
    game.state.turn = 3;
    place('p-warden', 4, 4, 26);
    place('p-lancer', 5, 5, 29);
    const archer = place('p-archer', 4, 3, 23);
    place('p-pyromancer', 3, 5, 18);
    place('p-mender', 3, 4, 24);
    place('p-scout', 6, 6, 21, { poison: 2 });
    const target = place('e-0-husk', 7, 3, 13);
    place('e-1-husk', 8, 5, 20);
    place('e-2-imp', 9, 2, 16);
    place('e-5-brute', 8, 4, 27, { burn: 1 });
    place('e-6-wraith', 8, 6, 19);
    game.state.units.find((u) => u.id === 'p-warden').acted = true;
    game.state.log = [
      'Mira hits Ash Husk for 9.',
      'Odile\u2019s Firestorm sets the Gloam Brute burning!',
      'Sable takes aim — check the forecast, then strike.',
    ];
    selectUnit(archer);
    game.targetKind = 'attack';
    openForecast(target);
    game.keepOverlays = true; // move + range overlays stay up behind the forecast
    const c = tileCenter(8, 4);
    spawnFloater(c.px, c.py - 54, 'BURNING', '#ef7d3c');
    spawnParticles(c.px, c.py - 16, '#ff9a5c', 16, 70);
  } else if (scene === 'boss') {
    startMap(2, {
      warden: { level: 3, xp: 40, bonus: { hp: 4, atk: 2, def: 1, spd: 1 } },
      archer: { level: 3, xp: 10, bonus: { hp: 4, atk: 2, def: 0, spd: 1 } },
      pyromancer: { level: 2, xp: 70, bonus: { hp: 2, atk: 1, def: 0, spd: 1 } },
    });
    game.state.turn = 4;
    game.state.phase = 'enemy';
    place('p-warden', 5, 4, 24);
    place('p-lancer', 4, 5, 19, { burn: 1 });
    place('p-archer', 3, 6, 23);
    place('p-pyromancer', 7, 5, 15);
    place('p-mender', 6, 6, 24);
    place('p-scout', 8, 4, 17, { slow: 1 });
    const boss = place('e-0-regent', 6, 2, 31, { burn: 2 });
    place('e-1-brute', 4, 3, 34);
    place('e-2-brute', 8, 3, 22);
    place('e-5-wraith', 3, 4, 12);
    place('e-6-wraith', 9, 4, 19);
    game.inspected = boss;
    game.threat = threatTiles(game.state, boss);
    game.state.log = [
      'Vesskar\u2019s Cinder Breath sets Tomas burning!',
      'Mira hits Vesskar for 8 — he is bleeding embers.',
      'The Pale Wraith slows Wren. Hold the shrines!',
    ];
    game.banner = { text: 'Enemy Phase', sub: 'Vesskar, Ashen Regent, takes the field', enemy: true, t0: -10, dur: 100, frozenK: 0.5 };
    const bc = tileCenter(6, 2);
    spawnFloater(bc.px, bc.py - 76, '8', '#ff8a6a', true);
    spawnParticles(bc.px, bc.py - 20, '#ff9a5c', 22, 95);
    const wc = tileCenter(5, 4);
    spawnParticles(wc.px, wc.py - 18, '#ffd97a', 12, 65);
  } else if (scene === 'campaign') {
    startMap(2, {});
    game.state.turn = 7;
    game.state.outcome = 'won';
    game.campaignStats = { turns: 19, kills: 23, damageDealt: 412, damageTaken: 188, heals: 74 };
    game.statsCounted = true;
    game.endKind = 'victory';
    game.screen = 'end';
  }
}
if (SCENE) stageScene(SCENE);

// ---- Render loop --------------------------------------------------------------
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  game.clock = ts / 1000;
  const t = game.clock;
  // Effects decay.
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt * 1.4;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floaters) { f.y += f.vy * dt; f.life -= dt * 0.85; }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  for (const pr of game.projectiles) pr.k = Math.min(1, pr.k + dt * 3.4);
  for (const [id, v] of game.flashes) {
    if (v - dt * 3.2 <= 0) game.flashes.delete(id); else game.flashes.set(id, v - dt * 3.2);
  }
  for (const [id, d] of game.dying) {
    d.alpha -= dt * 1.5;
    if (d.alpha <= 0) game.dying.delete(id);
  }
  if (game.banner && game.banner.frozenK === undefined
      && t - game.banner.t0 > game.banner.dur) game.banner = null;

  const view = buildView(t);
  game.view = view;
  drawSky(ctx, t);
  if (game.screen === 'end') {
    drawEndScreen(ctx, view);
  } else {
    drawBoard(ctx, game.state, t);
    drawOverlays(ctx, view, t);
    drawUnits(t);
    drawEffects(ctx, view);
    if (game.banner) {
      const k = game.banner.frozenK !== undefined ? game.banner.frozenK
        : Math.min(1, (t - game.banner.t0) / game.banner.dur);
      drawBanner(ctx, { ...game.banner, k });
    }
    if (game.screen === 'title') {
      drawTitle(ctx, view);
    } else {
      drawTopBar(ctx, view);
      drawPanel(ctx, view);
      drawBottomBar(ctx, view);
    }
  }
  if (game.helpOpen) drawHelp(ctx, view);
  requestAnimationFrame(frame);
}

function buildView(t) {
  const { state } = game;
  const hoverUnit = game.hoverTile ? unitAt(state, game.hoverTile.x, game.hoverTile.y) : null;
  const cursorUnit = unitAt(state, game.cursor.x, game.cursor.y);
  const cardUnit = game.mode === 'forecast' ? null
    : game.selected || hoverUnit || game.inspected || cursorUnit;
  const terrainTile = game.hoverTile || game.cursor;
  let path = null;
  if (game.mode === 'selected' && game.moveTiles && game.hoverTile) {
    const node = game.moveTiles.get(key(game.hoverTile.x, game.hoverTile.y));
    if (node && node.path.length > 1) path = node.path;
  }
  const showOverlays = game.mode === 'selected' || game.mode === 'target'
    || (game.mode === 'forecast' && game.keepOverlays)
    || (game.mode === 'menu');
  return {
    t, state, buttons: [], mouse: game.mouse, muted: audio.muted, busy: game.busy,
    selected: game.selected,
    moveTiles: showOverlays && game.mode !== 'menu' && game.mode !== 'target' ? game.moveTiles : null,
    attackTiles: showOverlays ? game.attackTiles : null,
    threatTiles: game.mode === 'idle' ? game.threat : null,
    path,
    cursor: game.screen === 'battle' ? game.cursor : null,
    cardUnit,
    enemyBlurb: cardUnit && cardUnit.side === 'enemy' ? ENEMIES[cardUnit.cls].blurb : '',
    terrainInfo: terrainTile ? terrainAt(state, terrainTile.x, terrainTile.y) : null,
    menu: game.mode === 'menu' && game.selected
      ? { unit: game.selected, items: menuItems() } : null,
    forecastInfo: game.mode === 'forecast' ? game.forecastInfo : null,
    hint: hintText(),
    floaters: game.floaters, particles: game.particles, projectiles: game.projectiles,
    endKind: game.endKind, campaignStats: game.campaignStats,
  };
}

function hintText() {
  if (game.screen !== 'battle') return '';
  if (game.busy) return game.state.phase === 'enemy' ? 'The spirits are moving…' : '';
  switch (game.mode) {
    case 'selected': return 'Blue: move · red ring: weapon range · click a foe in range to strike from here';
    case 'menu': return 'Choose an order — or Esc to undo the move';
    case 'target': return 'Click a highlighted target to see the forecast';
    case 'forecast': return 'Forecast shown — Strike to commit, Back to reconsider';
    default: return 'Click a keeper to move · click a spirit to see its threat range · Tab cycles keepers';
  }
}

function drawUnits(t) {
  const units = [...game.state.units.filter((u) => u.alive),
    ...[...game.dying.values()].map((d) => d.unit)];
  units.sort((a, b) => a.y - b.y);
  for (const unit of units) {
    let { px, py } = tileCenter(unit.x, unit.y);
    if (game.animMove && game.animMove.unitId === unit.id) {
      const { path, t0, dur } = game.animMove;
      const k = Math.min(1, (t - t0) / dur);
      const seg = k * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(seg));
      const frac = seg - i;
      const a = tileCenter(path[i].x, path[i].y);
      const b = tileCenter(path[i + 1].x, path[i + 1].y);
      px = a.px + (b.px - a.px) * frac;
      py = a.py + (b.py - a.py) * frac - Math.sin(frac * Math.PI) * 5;
    }
    const dying = game.dying.get(unit.id);
    // Target reticle on forecast / targeting candidates.
    const isTarget = (game.mode === 'forecast' && game.forecastInfo
        && game.forecastInfo.defender.id === unit.id)
      || (game.mode === 'target' && game.attackTiles && game.attackTiles.has(key(unit.x, unit.y)));
    if (isTarget) {
      ctx.strokeStyle = `rgba(255,110,80,${0.75 + 0.25 * Math.sin(t * 6)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(px, py + 26, 26, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff8a6a';
      ctx.beginPath();
      ctx.moveTo(px - 8, py - 62 + Math.sin(t * 6) * 3);
      ctx.lineTo(px + 8, py - 62 + Math.sin(t * 6) * 3);
      ctx.lineTo(px, py - 50 + Math.sin(t * 6) * 3);
      ctx.closePath(); ctx.fill();
    }
    drawUnit(ctx, unit, px, py, t, {
      selected: game.selected && game.selected.id === unit.id,
      flash: game.flashes.get(unit.id) || 0,
      lunge: game.lunges.get(unit.id) || 0,
      alpha: dying ? Math.max(0, dying.alpha) : undefined,
      flip: unit.side === 'enemy',
    });
  }
}

requestAnimationFrame(frame);
