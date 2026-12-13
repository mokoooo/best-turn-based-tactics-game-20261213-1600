// panels.js — every non-board surface of The Ninth Lantern: the top bar,
// the right-hand command panel (objective, turn order, unit card, damage
// forecast, action menu), the bottom log strip, and the title / help /
// map-clear / victory / defeat screens. Buttons register their rects in
// view.buttons so main.js can route clicks and keys to them.
import { CLASSES, MAPS, ROSTER, SKILLS, STATUS_INFO } from './data.js';
import { BOARD_X, BOARD_Y, PANEL_W, PANEL_X, TILE, VIEW_H, VIEW_W,
  drawLanternPost, drawUnit, font, roundRect, serif } from './art.js';

const INK = '#f6ecd8';
const DIM = '#cdbfa5';
const GOLD = '#e8b34b';
const PANEL_BG = 'rgba(26,19,42,0.88)';
const PANEL_LINE = 'rgba(232,179,75,0.45)';

function panelBox(ctx, x, y, w, h, fill = PANEL_BG) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

export function drawButton(ctx, view, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const hover = enabled && view.mouse && view.mouse.x >= x && view.mouse.x <= x + w
    && view.mouse.y >= y && view.mouse.y <= y + h;
  ctx.fillStyle = !enabled ? 'rgba(70,62,88,0.75)'
    : opts.primary ? (hover ? '#f2c464' : GOLD)
    : hover ? 'rgba(96,76,130,0.95)' : 'rgba(58,44,86,0.92)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = opts.primary ? 'rgba(120,80,20,0.9)' : 'rgba(232,179,75,0.55)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  ctx.fillStyle = !enabled ? '#9a90ad' : opts.primary ? '#33220c' : INK;
  ctx.font = font(opts.size || 16.5, 800);
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + (opts.sub ? -2 : 6));
  if (opts.sub) {
    ctx.font = font(12, 600);
    ctx.fillStyle = opts.primary ? '#5e451a' : DIM;
    ctx.fillText(opts.sub, x + w / 2, y + h / 2 + 15);
  }
  if (enabled) view.buttons.push({ id, x, y, w, h });
}

function wrapText(ctx, text, x, y, maxW, lineH, align = 'left') {
  const words = text.split(' ');
  let line = '', yy = y;
  ctx.textAlign = align;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, x, yy);
      yy += lineH;
      line = word;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineH;
}

// ---- Top bar -------------------------------------------------------------
export function drawTopBar(ctx, view) {
  const { state } = view;
  ctx.fillStyle = 'rgba(20,14,34,0.88)';
  ctx.fillRect(0, 0, VIEW_W, 66);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 66, VIEW_W, 2);
  drawLanternPost(ctx, 34, 56, view.t, 0.85);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = serif(24, 800);
  ctx.fillText('The Ninth Lantern', 56, 32);
  ctx.font = font(13.5, 600);
  ctx.fillStyle = DIM;
  ctx.fillText(state ? `${state.map.name} · ${state.map.objectiveText}` : 'A turn-based tactics tale', 56, 54);
  if (state) {
    const enemiesLeft = state.units.filter((u) => u.alive && u.side === 'enemy').length;
    const keepersLeft = state.units.filter((u) => u.alive && u.side === 'player').length;
    ctx.textAlign = 'right';
    ctx.font = font(15, 800);
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(`Keepers ${keepersLeft}  ·  Spirits ${enemiesLeft}`, VIEW_W - 24, 30);
    const phaseText = state.outcome ? (state.outcome === 'won' ? 'ISLE RELIT' : 'LANTERN LOST')
      : state.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE';
    ctx.font = font(15, 900);
    ctx.fillStyle = state.phase === 'player' && !state.outcome ? '#9fd0ff' : '#ff9a7a';
    ctx.fillText(`Turn ${state.turn} — ${phaseText}`, VIEW_W - 24, 54);
  }
}

// ---- Right command panel -------------------------------------------------
export function drawPanel(ctx, view) {
  const { state } = view;
  const x = PANEL_X, w = PANEL_W;
  panelBox(ctx, x, BOARD_Y, w, 528);
  let y = BOARD_Y + 16;
  // Objective.
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = font(12.5, 900);
  ctx.fillText('OBJECTIVE', x + 18, y + 6);
  ctx.fillStyle = INK;
  ctx.font = font(16, 700);
  y = wrapText(ctx, state.map.objectiveText, x + 18, y + 28, w - 36, 20);
  if (state.map.reinforcements && !state.reinforcementsDone) {
    ctx.fillStyle = '#ff9a7a';
    ctx.font = font(13, 700);
    ctx.fillText(`Ash drifts in on turn ${state.map.reinforcements.turn}…`, x + 18, y + 2);
    y += 18;
  }
  y += 8;
  ctx.strokeStyle = 'rgba(232,179,75,0.3)';
  ctx.beginPath(); ctx.moveTo(x + 18, y); ctx.lineTo(x + w - 18, y); ctx.stroke();
  y = drawTurnOrder(ctx, view, x + 18, y + 14, w - 36);
  ctx.strokeStyle = 'rgba(232,179,75,0.3)';
  ctx.beginPath(); ctx.moveTo(x + 18, y); ctx.lineTo(x + w - 18, y); ctx.stroke();
  // Context: forecast beats menu beats unit card.
  if (view.forecastInfo) drawForecast(ctx, view, x + 18, y + 16, w - 36);
  else if (view.menu) drawMenu(ctx, view, x + 18, y + 16, w - 36);
  else drawUnitCard(ctx, view, x + 18, y + 16, w - 36);
}

function drawTurnOrder(ctx, view, x, y, w) {
  const { state } = view;
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = font(12.5, 900);
  ctx.fillText('TURN ORDER', x, y + 4);
  ctx.fillStyle = DIM;
  ctx.font = font(12, 600);
  ctx.fillText(state.phase === 'player' ? 'keepers act now, then the spirits' : 'spirits act now, then the keepers', x + 104, y + 4);
  const row = (units, yy, label) => {
    ctx.fillStyle = DIM;
    ctx.font = font(11.5, 800);
    ctx.textAlign = 'left';
    ctx.fillText(label, x, yy + 16);
    units.forEach((u, i) => {
      const cx = x + 58 + i * 40, cy = yy + 13;
      const actedNow = u.acted && state.phase === u.side;
      ctx.globalAlpha = u.alive ? (actedNow ? 0.45 : 1) : 0.22;
      ctx.fillStyle = u.color;
      ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = view.selected && view.selected.id === u.id ? '#fff6e0'
        : u.side === 'player' ? 'rgba(255,205,92,0.9)' : 'rgba(232,92,72,0.9)';
      ctx.lineWidth = view.selected && view.selected.id === u.id ? 3 : 1.8;
      ctx.stroke();
      ctx.fillStyle = '#241a30';
      ctx.font = font(13, 900);
      ctx.textAlign = 'center';
      ctx.fillText(u.name[0], cx, cy + 4.5);
      if (actedNow && u.alive) {
        ctx.fillStyle = '#bfe8a8';
        ctx.font = font(13, 900);
        ctx.fillText('✓', cx + 12, cy - 8);
      }
      if (!u.alive) {
        ctx.strokeStyle = '#e05252'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9);
        ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
  };
  row(state.units.filter((u) => u.side === 'player'), y + 14, 'YOU');
  row(state.units.filter((u) => u.side === 'enemy').slice(0, 8), y + 50, 'FOES');
  return y + 92;
}

function statGrid(ctx, unit, x, y, w) {
  const stats = [
    ['ATK', unit.atk], ['DEF', unit.def], ['SPD', unit.spd],
    ['MOVE', unit.mov], ['RANGE', unit.range[0] === unit.range[1] ? `${unit.range[0]}` : `${unit.range[0]}–${unit.range[1]}`],
    ['LEVEL', unit.level],
  ];
  const cw = w / 3;
  stats.forEach(([label, value], i) => {
    const cx = x + (i % 3) * cw, cy = y + Math.floor(i / 3) * 40;
    ctx.fillStyle = 'rgba(255,246,224,0.07)';
    roundRect(ctx, cx + 2, cy, cw - 6, 34, 7); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = DIM;
    ctx.font = font(10.5, 900);
    ctx.fillText(label, cx + cw / 2 - 2, cy + 13);
    ctx.fillStyle = INK;
    ctx.font = font(17, 900);
    ctx.fillText(`${value}`, cx + cw / 2 - 2, cy + 30);
  });
  return y + 86;
}

function hpBar(ctx, unit, x, y, w) {
  ctx.fillStyle = 'rgba(12,9,20,0.85)';
  roundRect(ctx, x, y, w, 15, 5); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7fc24f' : frac > 0.25 ? GOLD : '#e05252';
  if (frac > 0) { roundRect(ctx, x + 1.5, y + 1.5, (w - 3) * frac, 12, 4); ctx.fill(); }
  ctx.fillStyle = '#fff8e8';
  ctx.font = font(12.5, 900);
  ctx.textAlign = 'center';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, x + w / 2, y + 12);
}

function drawUnitCard(ctx, view, x, y, w) {
  const unit = view.cardUnit;
  if (!unit) {
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = serif(21, 800);
    ctx.fillText('Select a keeper', x, y + 22);
    ctx.font = font(14.5, 600);
    ctx.fillStyle = DIM;
    let yy = wrapText(ctx, 'Blue tiles are where they can move; red tiles are where they can strike. Click a destination, then choose Attack, Skill, Heal or Wait.', x, y + 48, w, 20);
    yy = wrapText(ctx, 'Hover any tile or spirit to inspect it. Damage is always previewed before you commit — no blind swings.', x, yy + 8, w, 20);
    drawTerrainInfo(ctx, view, x, yy + 14, w);
    return;
  }
  // Portrait: the unit's own sprite, larger, on a soft disc.
  ctx.fillStyle = 'rgba(255,220,150,0.13)';
  ctx.beginPath(); ctx.arc(x + 44, y + 46, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? 'rgba(255,205,92,0.7)' : 'rgba(232,92,72,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawUnit(ctx, { ...unit, acted: false }, x + 44, y + 56, view.t, { still: true, hideActed: true, hideHp: true });
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = serif(unit.name.length > 14 ? 20 : 25, 800);
  ctx.fillText(unit.name, x + 98, y + 30);
  ctx.font = font(14, 700);
  ctx.fillStyle = unit.color;
  ctx.fillText(`${unit.className}${unit.boss ? ' · BOSS' : ''} · Lv ${unit.level}`, x + 98, y + 52);
  ctx.font = font(13, 600);
  ctx.fillStyle = DIM;
  ctx.fillText(unit.weapon + (unit.magic ? ' (magic)' : ''), x + 98, y + 72);
  if (unit.side === 'player') {
    ctx.fillText(`XP ${unit.xp} / 100`, x + 98, y + 90);
  }
  hpBar(ctx, unit, x, y + 100, w);
  let yy = statGrid(ctx, unit, x, y + 124, w);
  if (unit.skill) {
    const skill = SKILLS[unit.skill];
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = font(14.5, 900);
    ctx.fillText(`✦ ${skill.name}${unit.skillCd > 0 ? `  (ready in ${unit.skillCd})` : '  (ready)'}`, x, yy + 14);
    ctx.fillStyle = DIM;
    ctx.font = font(13, 600);
    yy = wrapText(ctx, skill.desc, x, yy + 34, w, 17);
  }
  const statuses = Object.keys(unit.status || {});
  if (statuses.length) {
    ctx.textAlign = 'left';
    ctx.font = font(13, 800);
    ctx.fillStyle = '#ffb84d';
    ctx.fillText(statuses.map((s) => STATUS_INFO[s].name).join(' · '), x, yy + 12);
    yy += 20;
  }
  ctx.font = font(13, 600);
  ctx.fillStyle = DIM;
  const blurb = (unit.side === 'player' ? CLASSES[unit.cls] : null)?.blurb
    || view.enemyBlurb || '';
  if (blurb) yy = wrapText(ctx, blurb, x, yy + 16, w, 17);
  drawTerrainInfo(ctx, view, x, Math.max(yy + 8, BOARD_Y + 452), w);
}

function drawTerrainInfo(ctx, view, x, y, w) {
  if (!view.terrainInfo || y > BOARD_Y + 512) return;
  const t = view.terrainInfo;
  ctx.strokeStyle = 'rgba(232,179,75,0.3)';
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + w, y - 8); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = font(14, 900);
  ctx.fillText(`▦ ${t.name}`, x, y + 10);
  ctx.fillStyle = DIM;
  ctx.font = font(12.5, 600);
  wrapText(ctx, t.note, x, y + 29, w, 16);
}

function drawMenu(ctx, view, x, y, w) {
  const unit = view.menu.unit;
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = serif(23, 800);
  ctx.fillText(`${unit.name} — orders`, x, y + 22);
  ctx.font = font(13.5, 600);
  ctx.fillStyle = DIM;
  ctx.fillText(`HP ${unit.hp}/${unit.maxHp} · ${unit.className} Lv ${unit.level}`, x, y + 44);
  let yy = y + 60;
  for (const item of view.menu.items) {
    drawButton(ctx, view, item.id, x, yy, w, item.sub ? 52 : 46, item.label,
      { sub: item.sub, enabled: item.enabled, primary: item.primary, size: 17 });
    yy += (item.sub ? 52 : 46) + 10;
  }
  ctx.font = font(12.5, 600);
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  wrapText(ctx, 'Keys: 1–4 choose · Esc undo move · E end turn · Tab next keeper', x, yy + 8, w, 17);
}

function forecastSide(ctx, unit, x, y, w, align) {
  ctx.textAlign = align;
  ctx.fillStyle = INK;
  ctx.font = serif(19, 800);
  ctx.fillText(unit.name, align === 'left' ? x : x + w, y);
  ctx.font = font(12, 700);
  ctx.fillStyle = unit.color;
  ctx.fillText(unit.className, align === 'left' ? x : x + w, y + 17);
  hpBar(ctx, unit, x, y + 26, w);
}

function drawForecast(ctx, view, x, y, w) {
  const { attacker, defender, fc, skillName } = view.forecastInfo;
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = font(12.5, 900);
  ctx.fillText(skillName ? `FORECAST — ${skillName.toUpperCase()}` : 'DAMAGE FORECAST', x, y + 6);
  const half = (w - 44) / 2;
  forecastSide(ctx, attacker, x, y + 36, half, 'left');
  forecastSide(ctx, defender, x + half + 44, y + 36, half, 'right');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9a7a';
  ctx.font = serif(24, 900);
  ctx.fillText('⚔', x + w / 2, y + 52);
  let yy = y + 96;
  if (fc.heal !== undefined) {
    ctx.fillStyle = '#bfe8a8';
    ctx.font = font(21, 900);
    ctx.fillText(`Mends ${fc.heal} HP`, x + w / 2, yy + 14);
    yy += 34;
  } else {
    const rows = [
      ['Damage', `${fc.damage}${fc.kills ? '  — LETHAL' : ''}`, fc.kills ? '#ff8a6a' : INK],
      ['Hit chance', `${fc.hit}%${fc.coverName ? `  (cover: ${fc.coverName})` : ''}`, INK],
      ['Critical', `${fc.crit}%  (×1.6 damage)`, INK],
    ];
    for (const [label, value, color] of rows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = DIM;
      ctx.font = font(14, 700);
      ctx.fillText(label, x + 6, yy + 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = color;
      ctx.font = font(16.5, 900);
      ctx.fillText(value, x + w - 6, yy + 12);
      yy += 27;
    }
    yy += 4;
    ctx.strokeStyle = 'rgba(232,179,75,0.3)';
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    yy += 22;
    ctx.textAlign = 'left';
    ctx.font = font(14.5, 800);
    if (fc.counter) {
      ctx.fillStyle = '#ff9a7a';
      ctx.fillText(`Counter: ${fc.counter.damage} dmg · ${fc.counter.hit}% hit · ${fc.counter.crit}% crit`, x + 6, yy);
    } else {
      ctx.fillStyle = '#bfe8a8';
      ctx.fillText(fc.kills ? 'No counter — the spirit falls first.' : 'No counter — out of their reach.', x + 6, yy);
    }
    yy += 16;
  }
  drawButton(ctx, view, 'confirm-attack', x, yy + 12, (w - 12) / 2, 50,
    fc.heal !== undefined ? '✦ Mend' : '⚔ Strike', { primary: true, size: 18 });
  drawButton(ctx, view, 'cancel-attack', x + (w + 12) / 2, yy + 12, (w - 12) / 2, 50, 'Back', { size: 17 });
  ctx.font = font(12.5, 600);
  ctx.fillStyle = DIM;
  ctx.textAlign = 'center';
  ctx.fillText('Enter confirms · Esc goes back', x + w / 2, yy + 84);
}

// ---- Bottom strip: log + phase buttons -----------------------------------
export function drawBottomBar(ctx, view) {
  const y = 648;
  ctx.fillStyle = 'rgba(20,14,34,0.9)';
  ctx.fillRect(0, y, VIEW_W, VIEW_H - y);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, y, VIEW_W, 2);
  ctx.textAlign = 'left';
  const lines = (view.state ? view.state.log : []).slice(-2);
  ctx.font = font(13.5, 600);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? INK : 'rgba(205,191,165,0.75)';
    ctx.fillText(`› ${line}`, 28, y + 24 + i * 17);
  });
  if (view.hint) {
    ctx.font = font(12.5, 600);
    ctx.fillStyle = DIM;
    ctx.fillText(view.hint, 28, y + 24 + Math.max(0, lines.length) * 17);
  }
  const bx = PANEL_X;
  const canEnd = view.state && view.state.phase === 'player' && !view.state.outcome && !view.busy;
  drawButton(ctx, view, 'end-turn', bx, y + 12, 196, 48, 'End Turn  (E)', { primary: canEnd, enabled: canEnd, size: 17 });
  drawButton(ctx, view, 'help', bx + 208, y + 12, 96, 48, 'Help (H)', { size: 15 });
  drawButton(ctx, view, 'mute', bx + 312, y + 12, 100, 48, view.muted ? 'Unmute' : 'Mute (M)', { size: 15 });
}

// ---- Title screen ---------------------------------------------------------
export function drawTitle(ctx, view) {
  // Title band across the top of the board.
  const bw = 12 * TILE;
  const grad = ctx.createLinearGradient(0, 60, 0, 250);
  grad.addColorStop(0, 'rgba(22,15,40,0.94)');
  grad.addColorStop(1, 'rgba(22,15,40,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(BOARD_X - 14, 58, bw + 28, 196);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = font(14, 900);
  ctx.fillText('· A TURN-BASED TACTICS TALE ·', BOARD_X + bw / 2, 96);
  ctx.fillStyle = '#fff3d8';
  ctx.font = serif(64, 900);
  ctx.fillText('The Ninth Lantern', BOARD_X + bw / 2, 158);
  ctx.font = font(16.5, 600);
  ctx.fillStyle = DIM;
  ctx.fillText('Eight lanterns are out. Six keepers, three floating isles, one last light to defend.', BOARD_X + bw / 2, 188);
  ctx.fillText('Move on the grid · preview every blow · use the pines, the high stone and the shrines.', BOARD_X + bw / 2, 212);
  drawLanternPost(ctx, BOARD_X + 52, 232, view.t, 1.15);
  drawLanternPost(ctx, BOARD_X + bw - 52, 232, view.t, 1.15);

  // Roster + start card along the bottom of the board.
  panelBox(ctx, BOARD_X - 14, 472, bw + 28, 166, 'rgba(22,15,40,0.92)');
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = font(12.5, 900);
  ctx.fillText('THE KEEPERS', BOARD_X + 14, 496);
  ROSTER.forEach((cls, i) => {
    const base = CLASSES[cls];
    const cx = BOARD_X + 56 + i * 84;
    const fake = { cls, side: 'player', name: base.keeper, color: base.color, x: i, y: 0,
      hp: base.hp, maxHp: base.hp, status: {}, acted: false, boss: false };
    drawUnit(ctx, fake, cx, 542, view.t, { hideActed: true, hideHp: true });
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.font = font(14.5, 900);
    ctx.fillText(base.keeper, cx, 592);
    ctx.fillStyle = base.color;
    ctx.font = font(12, 800);
    ctx.fillText(base.name, cx, 608);
  });
  drawButton(ctx, view, 'start', BOARD_X + bw - 268, 540, 248, 54, '▶  Begin the Campaign', { primary: true, size: 18 });
  drawButton(ctx, view, 'help', BOARD_X + bw - 268, 606, 248, 40, 'How to Play  (H)', { size: 15 });

  // Right rail: the three isles.
  panelBox(ctx, PANEL_X, BOARD_Y, PANEL_W, 528);
  let y = BOARD_Y + 28;
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = font(12.5, 900);
  ctx.fillText('THREE ISLES, THREE BATTLES', PANEL_X + 20, y);
  y += 12;
  MAPS.forEach((map, i) => {
    y += 26;
    drawLanternPost(ctx, PANEL_X + 34, y + 24, view.t + i, 0.9);
    ctx.fillStyle = INK;
    ctx.font = serif(19, 800);
    ctx.fillText(map.name, PANEL_X + 58, y);
    ctx.fillStyle = DIM;
    ctx.font = font(13.5, 600);
    y = wrapText(ctx, map.objectiveText, PANEL_X + 58, y + 20, PANEL_W - 82, 17) + 14;
  });
  ctx.strokeStyle = 'rgba(232,179,75,0.3)';
  ctx.beginPath(); ctx.moveTo(PANEL_X + 20, y); ctx.lineTo(PANEL_X + PANEL_W - 20, y); ctx.stroke();
  y += 26;
  ctx.fillStyle = INK;
  ctx.font = font(14.5, 800);
  ctx.fillText('Why it bites:', PANEL_X + 20, y);
  ctx.font = font(13.5, 600);
  ctx.fillStyle = DIM;
  const bullets = [
    'Damage, hit % and the counter are previewed before every strike.',
    'Forest cover, high-ground range, shrine healing, zones of control.',
    'Skills burn, poison, slow and mend — on cooldowns, so timing matters.',
    'Keepers level up across the campaign. If Mira falls, all is lost.',
  ];
  for (const b of bullets) {
    y = wrapText(ctx, `•  ${b}`, PANEL_X + 20, y + 20, PANEL_W - 40, 16) + 1;
  }
}

// ---- Help overlay ---------------------------------------------------------
export function drawHelp(ctx, view) {
  ctx.fillStyle = 'rgba(12,8,24,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panelBox(ctx, 150, 44, 980, 624, 'rgba(26,19,42,0.97)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d8';
  ctx.font = serif(36, 900);
  ctx.fillText('How to Play', VIEW_W / 2, 96);
  const col = (x, title, lines, y0 = 136) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = font(14, 900);
    ctx.fillText(title, x, y0);
    let y = y0 + 24;
    ctx.font = font(14, 600);
    ctx.fillStyle = INK;
    for (const line of lines) y = wrapText(ctx, line, x, y, 430, 19) + 7;
    return y;
  };
  col(196, 'YOUR TURN', [
    'Click a keeper (or Tab to cycle). Blue tiles: where they can move. Red tiles: where they can strike from.',
    'Click a blue tile to move — the dashed path previews the route. Esc undoes the move before you act.',
    'Then choose Attack, Skill, Heal or Wait. Hovering a foe shows the full forecast: damage, hit %, crit %, and the counter you would take.',
    'When every keeper has acted, press End Turn (E). The spirits then move and strike with the same rules.',
  ]);
  col(664, 'THE GROUND FIGHTS TOO', [
    'Ember Pines: +20 avoid, +1 def, slow to enter (Wren slips through).',
    'High Stone: ranged weapons reach +1 tile, hit +10, +1 damage.',
    'Lantern Shrine: restores 6 HP each phase. Skywater blocks all but the Rope Bridge.',
    'Zones of control: slipping past an enemy costs an extra step of movement.',
    'Burning and poison tick at phase start; slowed units move 2 less.',
  ]);
  col(196, 'THE KEEPERS', [
    'Mira the Warden (blade, Ember Arc) · Tomas the Lancer (Sky Lunge from 2 tiles).',
    'Sable the Archer (range 2–3, Pinning Volley) · Odile the Pyromancer (Firestorm splash).',
    'Pell the Mender (mends 12 HP) · Wren the Scout (fast, Ash Venom, crits often).',
  ], 416);
  col(664, 'THE ASH SPIRITS', [
    'Ash Husks shuffle and claw. Cinder Imps spit embers from exactly 2 tiles — corner them.',
    'Gloam Brutes are slow walls. Pale Wraiths drift fast and slow your blood.',
    'Vesskar breathes cinders at range 1–2. Burn him, pin him, and do not clump up.',
  ], 416);
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  ctx.font = font(14, 700);
  ctx.fillText('Keys: arrows/WASD cursor · Enter select/confirm · Esc back/undo · E end turn · Tab next keeper · H help · M mute', VIEW_W / 2, 590);
  ctx.fillText('Win each isle its own way: rout, seize the gate, or fell Vesskar. If Mira the Warden falls, the ninth lantern dies.', VIEW_W / 2, 614);
  drawButton(ctx, view, 'close-help', VIEW_W / 2 - 110, 624, 220, 40, 'Back to Battle', { primary: true, size: 16 });
}

// ---- Map clear / victory / defeat ----------------------------------------
export function drawCampaignMap(ctx, view, litCount) {
  // Three isles on a rising path, lanterns lit as they are won.
  const isles = [
    { x: 300, y: 470, name: 'Emberfall Steps' },
    { x: 640, y: 380, name: 'Skywater Crossing' },
    { x: 980, y: 286, name: 'The Ninth Lantern' },
  ];
  ctx.strokeStyle = 'rgba(255,214,140,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 10]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(isles[0].x, isles[0].y - 30);
  ctx.quadraticCurveTo(470, 360, isles[1].x, isles[1].y - 30);
  ctx.quadraticCurveTo(810, 300, isles[2].x, isles[2].y - 30);
  ctx.stroke();
  ctx.setLineDash([]);
  isles.forEach((isle, i) => {
    const lit = i < litCount;
    ctx.fillStyle = lit ? '#5e7a4a' : '#4a3f5e';
    ctx.beginPath(); ctx.ellipse(isle.x, isle.y, 118, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit ? '#4c3a52' : '#332a44';
    ctx.beginPath();
    ctx.moveTo(isle.x - 104, isle.y + 8);
    ctx.lineTo(isle.x + 104, isle.y + 8);
    ctx.lineTo(isle.x + 30, isle.y + 66);
    ctx.lineTo(isle.x, isle.y + 96);
    ctx.lineTo(isle.x - 44, isle.y + 58);
    ctx.closePath(); ctx.fill();
    // Pines, a keeper's cottage and extra lanterns dress each isle.
    for (const [dx, h] of [[-78, 34], [-58, 26], [64, 30], [84, 22]]) {
      ctx.fillStyle = lit ? '#2e5238' : '#3a3350';
      ctx.beginPath();
      ctx.moveTo(isle.x + dx - h * 0.32, isle.y - 4);
      ctx.lineTo(isle.x + dx, isle.y - 4 - h);
      ctx.lineTo(isle.x + dx + h * 0.32, isle.y - 4);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = lit ? '#7a5a3a' : '#443a58';
    ctx.fillRect(isle.x + 26, isle.y - 24, 30, 20);
    ctx.fillStyle = lit ? '#93392f' : '#332a44';
    ctx.beginPath();
    ctx.moveTo(isle.x + 22, isle.y - 24);
    ctx.lineTo(isle.x + 41, isle.y - 38);
    ctx.lineTo(isle.x + 60, isle.y - 24);
    ctx.closePath(); ctx.fill();
    if (lit) {
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(isle.x + 36, isle.y - 17, 8, 9);
      drawLanternPost(ctx, isle.x - 34, isle.y - 2, view.t + i, 0.8);
    }
    if (lit) drawLanternPost(ctx, isle.x, isle.y - 6, view.t + i * 2, 1.5);
    else {
      ctx.strokeStyle = '#2c2338'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(isle.x, isle.y - 6); ctx.lineTo(isle.x, isle.y - 44); ctx.stroke();
      ctx.fillStyle = '#241b30';
      roundRect(ctx, isle.x - 8, isle.y - 62, 16, 20, 3); ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = lit ? '#ffe9b8' : DIM;
    ctx.font = font(15, 900);
    ctx.fillText(isle.name, isle.x, isle.y + 44);
    ctx.font = font(12, 700);
    ctx.fillStyle = lit ? '#bfe8a8' : '#8d7fa8';
    ctx.fillText(lit ? '✦ relit' : 'dark', isle.x, isle.y + 62);
  });
}

export function drawEndScreen(ctx, view) {
  const { endKind, state, campaignStats } = view;
  ctx.fillStyle = 'rgba(14,10,28,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const victory = endKind === 'victory';
  const cleared = endKind === 'cleared';
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = font(14, 900);
  ctx.fillText(victory ? '· THE CAMPAIGN IS WON ·' : cleared ? '· ISLE RELIT ·' : '· THE LIGHT FAILS ·', VIEW_W / 2, 92);
  ctx.fillStyle = '#fff3d8';
  ctx.font = serif(56, 900);
  ctx.fillText(victory ? 'All Nine Lanterns Burn' : cleared ? `${state.map.name} — Relit!` : 'The Ninth Lantern Dies', VIEW_W / 2, 148);
  ctx.font = font(16, 600);
  ctx.fillStyle = DIM;
  const sub = victory
    ? 'Vesskar is ash on the wind. The keepers hang their lanterns and, for once, sleep.'
    : cleared
      ? MAPS[state.mapIndex + 1].intro
      : 'Mira falls, and the dark comes up the steps like a tide. Relight and try again.';
  wrapText(ctx, sub, VIEW_W / 2, 182, 860, 21, 'center');
  drawCampaignMap(ctx, view, victory ? 3 : cleared ? state.mapIndex + 1 : state.mapIndex);
  // Campaign tally.
  const stats = campaignStats || state.stats;
  const tally = [
    ['Turns taken', stats.turns ?? state.turn],
    ['Spirits felled', stats.kills],
    ['Damage dealt', stats.damageDealt],
    ['HP mended', stats.heals],
  ];
  tally.forEach(([label, value], i) => {
    const cx = VIEW_W / 2 - 330 + i * 220;
    ctx.fillStyle = 'rgba(26,19,42,0.9)';
    roundRect(ctx, cx - 96, 548, 192, 64, 10); ctx.fill();
    ctx.strokeStyle = PANEL_LINE; ctx.lineWidth = 1.4;
    roundRect(ctx, cx - 96, 548, 192, 64, 10); ctx.stroke();
    ctx.fillStyle = '#fff3d8';
    ctx.font = font(26, 900);
    ctx.fillText(`${value}`, cx, 580);
    ctx.fillStyle = DIM;
    ctx.font = font(12, 800);
    ctx.fillText(label.toUpperCase(), cx, 600);
  });
  if (cleared) {
    drawButton(ctx, view, 'next-map', VIEW_W / 2 - 150, 632, 300, 54, `▶  Sail to ${MAPS[state.mapIndex + 1].name.split('. ')[1]}`, { primary: true, size: 17 });
  } else if (victory) {
    drawButton(ctx, view, 'play-again', VIEW_W / 2 - 310, 632, 300, 54, '▶  Play Again', { primary: true, size: 17 });
    drawButton(ctx, view, 'to-title', VIEW_W / 2 + 10, 632, 300, 54, 'Title Screen', { size: 17 });
  } else {
    drawButton(ctx, view, 'retry-map', VIEW_W / 2 - 310, 632, 300, 54, '↻  Retry This Isle', { primary: true, size: 17 });
    drawButton(ctx, view, 'to-title', VIEW_W / 2 + 10, 632, 300, 54, 'Title Screen', { size: 17 });
  }
}
