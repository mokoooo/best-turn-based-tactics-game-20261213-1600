// art.js — all drawing for The Ninth Lantern: dusk sky over floating
// isles, the textured tile board, terrain features, the twelve unit
// silhouettes (six keepers, five ash spirits), range overlays and combat
// effects. Everything is canvas vector art; no image assets exist.
import { BOARD_H, BOARD_W } from './data.js';
import { tileHash } from './rng.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 66;
export const BOARD_X = 28;
export const BOARD_Y = 84;
export const PANEL_X = 840;
export const PANEL_W = 412;

export const tileCenter = (x, y) => ({
  px: BOARD_X + x * TILE + TILE / 2,
  py: BOARD_Y + y * TILE + TILE / 2,
});
export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H ? { x, y } : null;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
export const font = (size, weight = 600) => `${weight} ${size}px ${FONT}`;
export const SERIF = '"Iowan Old Style", Palatino, Georgia, serif';
export const serif = (size, weight = 700) => `${weight} ${size}px ${SERIF}`;

// ---- Sky and backdrop ---------------------------------------------------
export function drawSky(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1b1430');
  grad.addColorStop(0.45, '#35224d');
  grad.addColorStop(0.78, '#6e3a56');
  grad.addColorStop(1, '#a35a44');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars fading toward the horizon.
  for (let i = 0; i < 130; i++) {
    const sx = tileHash(i, 3, 11) * VIEW_W;
    const sy = tileHash(i, 7, 12) * 380;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.fillStyle = `rgba(255,240,214,${(0.75 - sy / 560) * tw})`;
    ctx.fillRect(sx, sy, i % 9 === 0 ? 2.4 : 1.5, i % 9 === 0 ? 2.4 : 1.5);
  }
  // Moon with a soft halo, upper right.
  const halo = ctx.createRadialGradient(1140, 92, 8, 1140, 92, 120);
  halo.addColorStop(0, 'rgba(255,226,170,0.5)');
  halo.addColorStop(1, 'rgba(255,226,170,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(1000, -40, 280, 280);
  ctx.fillStyle = '#f7e3b8';
  ctx.beginPath(); ctx.arc(1140, 92, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(214,182,130,0.55)';
  ctx.beginPath(); ctx.arc(1128, 82, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1152, 104, 5, 0, Math.PI * 2); ctx.fill();
  // Distant floating isles, two depth layers, slow drift.
  drawFarIsles(ctx, t, 0.35, 'rgba(43,30,66,0.85)', 150);
  drawFarIsles(ctx, t, 0.7, 'rgba(58,38,78,0.95)', 250);
  // Cloud sea at the bottom.
  for (let i = 0; i < 26; i++) {
    const cx = ((tileHash(i, 21, 5) * 1500 + t * (4 + (i % 5))) % 1500) - 110;
    const cy = 640 + tileHash(i, 23, 6) * 70;
    const r = 46 + tileHash(i, 29, 7) * 70;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    cg.addColorStop(0, 'rgba(255,205,170,0.20)');
    cg.addColorStop(1, 'rgba(255,205,170,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Drifting embers.
  for (let i = 0; i < 34; i++) {
    const ex = (tileHash(i, 31, 8) * VIEW_W + Math.sin(t * 0.4 + i) * 14 + VIEW_W) % VIEW_W;
    const ey = (tileHash(i, 37, 9) * VIEW_H - t * (7 + (i % 4) * 3)) % VIEW_H;
    ctx.fillStyle = `rgba(255,${150 + (i % 5) * 16},70,${0.25 + 0.4 * Math.abs(Math.sin(t + i * 2.1))})`;
    ctx.beginPath(); ctx.arc(ex, ey < 0 ? ey + VIEW_H : ey, 1.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFarIsles(ctx, t, speed, color, baseY) {
  ctx.fillStyle = color;
  for (let i = 0; i < 7; i++) {
    const w = 90 + tileHash(i, baseY, 3) * 170;
    const x = ((tileHash(i, baseY, 4) * 1600 + t * speed * 6) % 1600) - 180;
    const y = baseY + tileHash(i, baseY, 5) * 130 + Math.sin(t * 0.22 + i * 2.4) * 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w * 0.72, y + 16);
    ctx.lineTo(x + w * 0.5, y + 52 + tileHash(i, baseY, 6) * 30);
    ctx.lineTo(x + w * 0.28, y + 16);
    ctx.closePath(); ctx.fill();
    // A tiny lantern dot on each far isle.
    ctx.fillStyle = 'rgba(255,196,96,0.9)';
    ctx.beginPath(); ctx.arc(x + w * 0.5, y - 6, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
  }
}

// ---- Board --------------------------------------------------------------
const TILE_COLORS = {
  plain: ['#7d9b5e', '#749356'],
  forest: ['#4d7350', '#456a49'],
  high: ['#a08b6d', '#97825f'],
  water: ['#4a7fa5', '#43769c'],
  bridge: ['#9a7648', '#8f6d42'],
  ruin: ['#6f6a72', '#655f6a'],
  shrine: ['#8fae6b', '#84a361'],
  gate: ['#b09a5e', '#a68e52'],
};

export function drawBoard(ctx, state, t) {
  const bw = BOARD_W * TILE, bh = BOARD_H * TILE;
  // Island slab: shadow, rocky underside, rim.
  ctx.fillStyle = 'rgba(10,6,20,0.45)';
  ctx.beginPath();
  ctx.ellipse(BOARD_X + bw / 2, BOARD_Y + bh + 66, bw * 0.46, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  const rock = ctx.createLinearGradient(0, BOARD_Y + bh, 0, BOARD_Y + bh + 74);
  rock.addColorStop(0, '#5b4a5e');
  rock.addColorStop(1, '#2e2338');
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(BOARD_X - 6, BOARD_Y + bh);
  ctx.lineTo(BOARD_X + bw + 6, BOARD_Y + bh);
  ctx.lineTo(BOARD_X + bw * 0.8, BOARD_Y + bh + 34);
  ctx.lineTo(BOARD_X + bw * 0.55, BOARD_Y + bh + 72);
  ctx.lineTo(BOARD_X + bw * 0.3, BOARD_Y + bh + 40);
  ctx.lineTo(BOARD_X + bw * 0.12, BOARD_Y + bh + 22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      drawTile(ctx, state, x, y, t);
    }
  }
  // Grid lines over everything, soft.
  ctx.strokeStyle = 'rgba(20,26,18,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= BOARD_W; x++) {
    ctx.moveTo(BOARD_X + x * TILE + 0.5, BOARD_Y);
    ctx.lineTo(BOARD_X + x * TILE + 0.5, BOARD_Y + bh);
  }
  for (let y = 0; y <= BOARD_H; y++) {
    ctx.moveTo(BOARD_X, BOARD_Y + y * TILE + 0.5);
    ctx.lineTo(BOARD_X + bw, BOARD_Y + y * TILE + 0.5);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, bw + 2, bh + 2);
}

function drawTile(ctx, state, x, y, t) {
  const ch = state.rows[y][x];
  const kind = { '.': 'plain', F: 'forest', H: 'high', W: 'water', B: 'bridge', '#': 'ruin', S: 'shrine', G: 'gate' }[ch];
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const [c1, c2] = TILE_COLORS[kind];
  ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
  ctx.fillRect(px, py, TILE, TILE);
  // Seeded texture speckles.
  for (let i = 0; i < 7; i++) {
    const sx = px + 5 + tileHash(x * 7 + i, y * 13, 21) * (TILE - 10);
    const sy = py + 5 + tileHash(x * 11, y * 7 + i, 22) * (TILE - 10);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,230,0.10)' : 'rgba(24,34,20,0.13)';
    ctx.fillRect(sx, sy, 3.2, 2.2);
  }
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (kind === 'plain' || kind === 'shrine' || kind === 'gate') {
    // Grass tufts and occasional tiny flowers.
    ctx.strokeStyle = 'rgba(46,74,38,0.75)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const gx = px + 10 + tileHash(x + i * 3, y, 31) * (TILE - 20);
      const gy = py + TILE - 9 - tileHash(x, y + i * 5, 32) * 16;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.5, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 3.5, gy - 7);
      ctx.moveTo(gx + 6, gy); ctx.lineTo(gx + 9, gy - 5);
      ctx.stroke();
    }
    if (tileHash(x, y, 33) > 0.72) {
      ctx.fillStyle = '#f4c95d';
      ctx.beginPath(); ctx.arc(px + 14 + tileHash(x, y, 34) * 38, py + 14 + tileHash(x, y, 35) * 30, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (kind === 'forest') {
    drawPine(ctx, px + 18, py + 46, 30, '#2e5238');
    drawPine(ctx, px + 46, py + 50, 38, '#35603f');
    drawPine(ctx, px + 33, py + 34, 24, '#3f7050');
  } else if (kind === 'high') {
    // Rocky plateau with a cliff lip and strata.
    ctx.fillStyle = 'rgba(70,54,38,0.55)';
    ctx.fillRect(px, py + TILE - 13, TILE, 13);
    ctx.strokeStyle = 'rgba(60,44,30,0.6)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const ly = py + 14 + i * 13 + tileHash(x, y + i, 41) * 5;
      ctx.beginPath();
      ctx.moveTo(px + 7, ly);
      ctx.lineTo(px + 26, ly + 3);
      ctx.lineTo(px + 44, ly - 2);
      ctx.lineTo(px + TILE - 7, ly + 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,240,210,0.20)';
    ctx.fillRect(px + 3, py + 3, TILE - 6, 5);
    // Little summit pennant.
    ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + TILE - 13, py + 22); ctx.lineTo(px + TILE - 13, py + 7); ctx.stroke();
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath();
    ctx.moveTo(px + TILE - 13, py + 7); ctx.lineTo(px + TILE - 3, py + 10.5); ctx.lineTo(px + TILE - 13, py + 14);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'water') {
    ctx.strokeStyle = 'rgba(220,242,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 15 + i * 18;
      const off = Math.sin(t * 1.6 + x * 1.3 + y + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 22 + off, wy - 4, px + 36 + off, wy);
      ctx.quadraticCurveTo(px + 48 + off, wy + 4, px + TILE - 8 + off, wy);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(px, py, TILE, 7);
  } else if (kind === 'bridge') {
    ctx.fillStyle = '#7c5a34';
    ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.strokeStyle = 'rgba(52,34,18,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + i * (TILE / 4), py + 8);
      ctx.lineTo(px + i * (TILE / 4), py + TILE - 8);
      ctx.stroke();
    }
    ctx.strokeStyle = '#5d4226';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, py + 10); ctx.lineTo(px + TILE, py + 10);
    ctx.moveTo(px, py + TILE - 10); ctx.lineTo(px + TILE, py + TILE - 10);
    ctx.stroke();
  } else if (kind === 'ruin') {
    ctx.fillStyle = '#57525e';
    ctx.fillRect(px + 8, py + 18, 15, TILE - 18);
    ctx.fillRect(px + 40, py + 8, 15, TILE - 8);
    ctx.fillStyle = '#6d6775';
    ctx.fillRect(px + 5, py + 12, 21, 8);
    ctx.fillRect(px + 37, py + 2, 21, 8);
    ctx.strokeStyle = 'rgba(28,24,34,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 15, py + 22); ctx.lineTo(px + 12, py + 40); ctx.lineTo(px + 17, py + 56);
    ctx.moveTo(px + 47, py + 14); ctx.lineTo(px + 51, py + 34); ctx.lineTo(px + 46, py + 52);
    ctx.stroke();
    ctx.fillStyle = 'rgba(120,160,90,0.8)';
    ctx.beginPath(); ctx.ellipse(px + 30, py + TILE - 7, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'shrine') {
    drawLanternPost(ctx, cx - 17, cy + 14, t, 1);
    drawLanternPost(ctx, cx + 17, cy + 14, t, 1);
    ctx.strokeStyle = 'rgba(255,214,140,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy + 16, 24, 8, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === 'gate') {
    // The Ninth Gate: two pillars, a lintel, and a burning gold ring.
    ctx.fillStyle = '#6e5636';
    ctx.fillRect(cx - 24, cy - 22, 8, 44);
    ctx.fillRect(cx + 16, cy - 22, 8, 44);
    ctx.fillStyle = '#84683f';
    ctx.fillRect(cx - 29, cy - 29, 58, 8);
    ctx.fillRect(cx - 24, cy - 16, 48, 5);
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
    ctx.strokeStyle = `rgba(255,205,92,${pulse})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy + 2, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = `rgba(255,226,150,${0.5 * pulse})`;
    ctx.beginPath(); ctx.arc(cx, cy + 2, 8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPine(ctx, x, baseY, h, color) {
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(x - 2, baseY - 6, 4, 7);
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const w = (h * 0.62) * (1 - i * 0.24);
    const y = baseY - 4 - i * (h * 0.3);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x, y - h * 0.42);
    ctx.lineTo(x + w / 2, y);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,180,90,0.85)';
  ctx.beginPath(); ctx.arc(x, baseY - h - 2, 1.8, 0, Math.PI * 2); ctx.fill();
}

export function drawLanternPost(ctx, x, baseY, t, scale = 1) {
  ctx.strokeStyle = '#3d2c1c';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, baseY - 26 * scale); ctx.stroke();
  const flicker = 0.8 + 0.2 * Math.sin(t * 5 + x);
  const glow = ctx.createRadialGradient(x, baseY - 32 * scale, 2, x, baseY - 32 * scale, 26 * scale);
  glow.addColorStop(0, `rgba(255,205,105,${0.55 * flicker})`);
  glow.addColorStop(1, 'rgba(255,205,105,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 28 * scale, baseY - 60 * scale, 56 * scale, 56 * scale);
  ctx.fillStyle = '#2e2118';
  roundRect(ctx, x - 6 * scale, baseY - 40 * scale, 12 * scale, 15 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = `rgba(255,214,130,${flicker})`;
  roundRect(ctx, x - 4 * scale, baseY - 38 * scale, 8 * scale, 11 * scale, 2 * scale);
  ctx.fill();
}

// ---- Overlays -----------------------------------------------------------
export function drawOverlays(ctx, view, t) {
  const paint = (tiles, fill, stroke, width = 1.6) => {
    for (const k of tiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = fill;
      ctx.fillRect(BOARD_X + x * TILE + 1.5, BOARD_Y + y * TILE + 1.5, TILE - 3, TILE - 3);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        const inset = 1.5 + width / 2;
        ctx.strokeRect(BOARD_X + x * TILE + inset, BOARD_Y + y * TILE + inset,
          TILE - inset * 2, TILE - inset * 2);
      }
    }
  };
  if (view.threatTiles) paint(view.threatTiles, 'rgba(214,69,65,0.13)', null);
  if (view.moveTiles) paint(view.moveTiles.keys(), 'rgba(84,160,255,0.34)', 'rgba(170,214,255,0.85)');
  // Weapon-range ring: drawn last, thicker and more opaque than the blue
  // move tiles so the strike zone reads at a glance without hiding units.
  if (view.attackTiles) paint(view.attackTiles, 'rgba(232,60,44,0.44)', 'rgba(255,92,72,0.98)', 3.4);
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,200,0.95)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const { px, py } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (view.cursor) {
    const { x, y } = view.cursor;
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    ctx.strokeStyle = 'rgba(255,246,220,0.95)';
    ctx.lineWidth = 2.6;
    const c = 13;
    for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1],
        [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
      ctx.stroke();
    }
  }
}

// ---- Units --------------------------------------------------------------
export function drawUnit(ctx, unit, px, py, t, opts = {}) {
  const scale = unit.boss ? 1.34 : unit.cls === 'brute' ? 1.16 : unit.cls === 'imp' ? 0.86 : 1;
  const bob = opts.still ? 0 : Math.sin(t * 2.2 + (unit.x * 3 + unit.y * 7)) * 1.6;
  const groundY = py + 24;
  // Team ring + shadow.
  ctx.fillStyle = 'rgba(12,16,10,0.35)';
  ctx.beginPath(); ctx.ellipse(px, groundY + 3, 19 * scale, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? 'rgba(255,205,92,0.95)' : 'rgba(232,92,72,0.95)';
  ctx.lineWidth = opts.selected ? 3.6 : 2.2;
  ctx.beginPath(); ctx.ellipse(px, groundY + 3, (opts.selected ? 22 + Math.sin(t * 5) * 1.6 : 20) * scale, 7.5, 0, 0, Math.PI * 2); ctx.stroke();

  ctx.save();
  ctx.translate(px, groundY + bob);
  ctx.scale(scale * (opts.flip ? -1 : 1), scale);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  const lunge = opts.lunge || 0;
  ctx.translate(lunge * 14, -Math.abs(lunge) * 4);
  if (unit.side === 'player') drawKeeper(ctx, unit, t);
  else drawSpirit(ctx, unit, t);
  ctx.restore();

  if (opts.flash > 0) {
    ctx.fillStyle = `rgba(255,240,220,${opts.flash * 0.75})`;
    ctx.beginPath(); ctx.ellipse(px, py - 2, 20 * scale, 27 * scale, 0, 0, Math.PI * 2); ctx.fill();
  }
  // HP bar with numbers on the boss / selected.
  if (opts.hideHp) return;
  const bw = 44 * scale, bx = px - bw / 2, by = py - 38 * scale;
  ctx.fillStyle = 'rgba(16,12,20,0.78)';
  roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 8, 3); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7fc24f' : frac > 0.25 ? '#e8b34b' : '#e05252';
  if (unit.side === 'enemy') ctx.fillStyle = frac > 0.5 ? '#d96a4a' : frac > 0.25 ? '#e8b34b' : '#e05252';
  roundRect(ctx, bx, by, bw * frac, 5, 2.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,248,232,0.95)';
  ctx.font = font(10.5, 800);
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, px, by - 3.5);
  // Status pips.
  const statuses = Object.keys(unit.status || {});
  statuses.forEach((s, i) => {
    ctx.fillStyle = s === 'burn' ? '#ef7d3c' : s === 'poison' ? '#9bc53d' : '#7fc8bc';
    ctx.beginPath(); ctx.arc(px - 14 + i * 13, by + 13, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1426';
    ctx.font = font(8.5, 900);
    ctx.fillText(s[0].toUpperCase(), px - 14 + i * 13, by + 16);
  });
  if (unit.acted && unit.side === 'player' && !opts.hideActed) {
    ctx.fillStyle = 'rgba(30,26,44,0.38)';
    ctx.beginPath(); ctx.ellipse(px, py - 2, 21 * scale, 28 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(240,236,255,0.9)';
    ctx.font = font(11, 800);
    ctx.fillText('done', px, py + 34);
  }
}

function cloak(ctx, color, dark, w = 15, h = 34) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.quadraticCurveTo(-w - 2, -h * 0.7, -w * 0.45, -h);
  ctx.lineTo(w * 0.45, -h);
  ctx.quadraticCurveTo(w + 2, -h * 0.7, w, 0);
  ctx.quadraticCurveTo(w * 0.4, -4, 0, 0);
  ctx.quadraticCurveTo(-w * 0.4, -4, -w, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(0, -h); ctx.lineTo(w * 0.45, -h);
  ctx.quadraticCurveTo(w + 2, -h * 0.7, w, 0);
  ctx.quadraticCurveTo(w * 0.4, -4, 0, 0);
  ctx.closePath(); ctx.fill();
}

function head(ctx, skin, hair, hood = false) {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -41, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,26,18,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = hair;
  if (hood) {
    ctx.beginPath();
    ctx.arc(0, -42, 12, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(13, -30, 9, -27);
    ctx.lineTo(-9, -27);
    ctx.quadraticCurveTo(-13, -30, -12, -42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, -40, 8, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, -44.5, 9.8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-9.8, -45, 4, 9);
    ctx.fillRect(5.8, -45, 4, 9);
  }
  ctx.fillStyle = '#2b1d16';
  ctx.beginPath(); ctx.arc(-3.4, -40.5, 1.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.4, -40.5, 1.35, 0, Math.PI * 2); ctx.fill();
}

function drawKeeper(ctx, unit, t) {
  const c = unit.color;
  const dark = 'rgba(32,22,34,0.85)';
  if (unit.cls === 'warden') {
    cloak(ctx, '#8c5a2b', dark, 16, 36);
    ctx.fillStyle = c; ctx.fillRect(-13, -30, 26, 7); // gold sash
    head(ctx, '#f0c297', '#5a3a22');
    // Shield on the left, dawnbrand raised on the right.
    ctx.fillStyle = '#7a4a26';
    ctx.beginPath();
    ctx.moveTo(-24, -34); ctx.lineTo(-11, -34); ctx.lineTo(-12, -12); ctx.lineTo(-17.5, -5); ctx.lineTo(-23, -12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(-17.5, -22, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e9edf2'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(13, -26); ctx.lineTo(26, -46); ctx.stroke();
    ctx.strokeStyle = '#8c5a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, -29); ctx.lineTo(16, -23); ctx.stroke();
  } else if (unit.cls === 'lancer') {
    cloak(ctx, '#4f7a45', dark, 14, 35);
    head(ctx, '#c98a5e', '#2e2018');
    ctx.strokeStyle = '#7c5a34'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(15, 2); ctx.lineTo(19, -56); ctx.stroke();
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(19, -66); ctx.lineTo(23.5, -53); ctx.lineTo(14.5, -53);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath();
    ctx.moveTo(19, -52); ctx.lineTo(30, -47); ctx.lineTo(19, -42);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'archer') {
    cloak(ctx, '#3d6b96', dark, 13.5, 34);
    head(ctx, '#f0c297', '#31435c', true);
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(16, -28, 19, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,240,225,0.9)'; ctx.lineWidth = 1.3;
    const bx = 16 + 19 * Math.cos(Math.PI * 0.62), by = 19 * Math.sin(Math.PI * 0.62);
    ctx.beginPath(); ctx.moveTo(bx, -28 - by); ctx.lineTo(bx, -28 + by); ctx.stroke();
    ctx.strokeStyle = '#e9edf2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, -28); ctx.lineTo(30, -28); ctx.stroke();
    ctx.fillStyle = '#e05252';
    ctx.beginPath();
    ctx.moveTo(2, -28); ctx.lineTo(-4, -32); ctx.lineTo(-3, -28); ctx.lineTo(-4, -24);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'pyromancer') {
    cloak(ctx, '#93392f', dark, 14, 36);
    head(ctx, '#e8b58c', '#7a2e22', true);
    ctx.strokeStyle = '#4a2c1c'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(18, -48); ctx.stroke();
    const flicker = 0.85 + 0.15 * Math.sin(t * 7);
    const glow = ctx.createRadialGradient(18, -54, 2, 18, -54, 17);
    glow.addColorStop(0, `rgba(255,190,90,${0.85 * flicker})`);
    glow.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, -72, 36, 36);
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.moveTo(18, -64);
    ctx.quadraticCurveTo(25, -52, 18, -46);
    ctx.quadraticCurveTo(11, -52, 18, -64);
    ctx.fill();
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath(); ctx.arc(18, -52, 3.2, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'mender') {
    cloak(ctx, '#e6dcc0', dark, 14, 35);
    ctx.fillStyle = '#c9a44f'; ctx.fillRect(-12, -26, 24, 4.5);
    head(ctx, '#f4cf9f', '#e6dcc0', true);
    // Dawn bell on a cord, held high.
    ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, -30); ctx.lineTo(19, -44); ctx.stroke();
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath();
    ctx.moveTo(13, -34); ctx.quadraticCurveTo(13, -46, 19, -46);
    ctx.quadraticCurveTo(25, -46, 25, -34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9a742f'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(19, -32.5, 2.6, 0, Math.PI * 2); ctx.fill();
    const glow = ctx.createRadialGradient(19, -40, 2, 19, -40, 20);
    glow.addColorStop(0, 'rgba(255,230,160,0.5)');
    glow.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-2, -61, 42, 42);
  } else { // scout
    cloak(ctx, '#5d4a8a', dark, 12.5, 33);
    head(ctx, '#e8b58c', '#463a6e', true);
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(12, -24); ctx.lineTo(23, -36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -24); ctx.lineTo(-22, -33); ctx.stroke();
    ctx.fillStyle = '#2e2450';
    ctx.fillRect(-10, -20, 20, 4);
  }
}

function drawSpirit(ctx, unit, t) {
  const dark = 'rgba(16,12,22,0.9)';
  const eyeGlow = (x, y, r = 1.7, color = '#ffb84d') => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  if (unit.cls === 'husk') {
    cloak(ctx, '#5e574c', dark, 15, 32);
    ctx.fillStyle = '#7d7565';
    ctx.beginPath(); ctx.arc(0, -38, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#4c463c';
    ctx.beginPath(); ctx.arc(0, -42, 9.8, Math.PI, Math.PI * 2); ctx.fill();
    eyeGlow(-3.4, -37.5); eyeGlow(3.4, -37.5);
    ctx.strokeStyle = '#3a352c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-3, -31.5); ctx.lineTo(3, -31.5); ctx.stroke();
    ctx.strokeStyle = '#cfc6b4'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 13, -22); ctx.lineTo(s * 21, -13);
      ctx.moveTo(s * 14, -19); ctx.lineTo(s * 23, -17);
      ctx.stroke();
    }
    // Cracks of ember light.
    ctx.strokeStyle = 'rgba(255,140,60,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-5, -26); ctx.lineTo(-2, -18); ctx.lineTo(-6, -11);
    ctx.moveTo(6, -24); ctx.lineTo(4, -15);
    ctx.stroke();
  } else if (unit.cls === 'imp') {
    // Wings first, behind the body.
    ctx.fillStyle = 'rgba(120,52,38,0.92)';
    for (const s of [-1, 1]) {
      const flap = Math.sin(t * 9 + unit.x) * 3;
      ctx.beginPath();
      ctx.moveTo(s * 7, -30);
      ctx.quadraticCurveTo(s * 26, -44 + flap, s * 30, -30 + flap);
      ctx.quadraticCurveTo(s * 20, -28, s * 24, -18);
      ctx.quadraticCurveTo(s * 13, -20, s * 8, -16);
      ctx.closePath(); ctx.fill();
    }
    cloak(ctx, '#a34a28', dark, 12, 30);
    ctx.fillStyle = '#c25e33';
    ctx.beginPath(); ctx.arc(0, -37, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#5e2c18';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 6, -44); ctx.lineTo(s * 13, -54); ctx.lineTo(s * 10, -42);
      ctx.closePath(); ctx.fill();
    }
    eyeGlow(-3.2, -36.5, 1.9, '#ffd97a'); eyeGlow(3.2, -36.5, 1.9, '#ffd97a');
    ctx.strokeStyle = '#4c2113'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, -31, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    const glow = ctx.createRadialGradient(0, -24, 2, 0, -24, 13);
    glow.addColorStop(0, 'rgba(255,170,80,0.75)');
    glow.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-14, -38, 28, 28);
  } else if (unit.cls === 'brute') {
    cloak(ctx, '#4c5240', dark, 19, 36);
    ctx.fillStyle = '#5d6450';
    ctx.beginPath(); ctx.ellipse(-17, -33, 9, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, -33, 9, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#77806a';
    ctx.beginPath(); ctx.arc(0, -40, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#3c4234';
    ctx.fillRect(-10, -49, 20, 6);
    eyeGlow(-3.6, -39, 1.8, '#ff9a5c'); eyeGlow(3.6, -39, 1.8, '#ff9a5c');
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath();
    ctx.moveTo(-4, -32); ctx.lineTo(-2.4, -27.5); ctx.lineTo(-0.8, -32);
    ctx.moveTo(1, -32); ctx.lineTo(2.6, -27.5); ctx.lineTo(4.2, -32);
    ctx.fill();
    // Ruin maul resting on the ground.
    ctx.strokeStyle = '#5d4226'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(20, -30); ctx.lineTo(27, -4); ctx.stroke();
    ctx.fillStyle = '#6d6775';
    roundRect(ctx, 12, -42, 17, 15, 3); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.stroke();
  } else if (unit.cls === 'wraith') {
    const sway = Math.sin(t * 1.8 + unit.y * 2) * 2;
    ctx.fillStyle = 'rgba(168,188,212,0.88)';
    ctx.beginPath();
    ctx.moveTo(-13 + sway, 2);
    ctx.quadraticCurveTo(-16, -26, -7, -38);
    ctx.quadraticCurveTo(0, -46, 7, -38);
    ctx.quadraticCurveTo(16, -26, 13 + sway, 2);
    ctx.quadraticCurveTo(7, -5, 2, 2);
    ctx.quadraticCurveTo(-3, -5, -8, 2);
    ctx.quadraticCurveTo(-11, -3, -13 + sway, 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,90,120,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#22304a';
    ctx.beginPath(); ctx.ellipse(0, -37, 7.5, 9, 0, 0, Math.PI * 2); ctx.fill();
    eyeGlow(-2.8, -38, 1.8, '#aee6ff'); eyeGlow(2.8, -38, 1.8, '#aee6ff');
    ctx.strokeStyle = 'rgba(174,230,255,0.85)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(11, -24); ctx.quadraticCurveTo(20, -20, 23, -12);
    ctx.moveTo(-11, -24); ctx.quadraticCurveTo(-20, -20, -23, -12);
    ctx.stroke();
  } else { // regent, the boss
    cloak(ctx, '#4a2438', dark, 17, 42);
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath();
    ctx.moveTo(-7, -40); ctx.lineTo(7, -40); ctx.lineTo(11, -6); ctx.lineTo(0, -1); ctx.lineTo(-11, -6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8c9b8';
    ctx.beginPath(); ctx.arc(0, -47, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.stroke();
    // Horned crown.
    ctx.fillStyle = '#2e1c26';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 7, -54);
      ctx.quadraticCurveTo(s * 19, -60, s * 21, -72);
      ctx.quadraticCurveTo(s * 12, -64, s * 5, -60);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#e8b34b';
    ctx.fillRect(-8, -58, 16, 5);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6 - 2.6, -58); ctx.lineTo(i * 6, -66); ctx.lineTo(i * 6 + 2.6, -58);
      ctx.closePath(); ctx.fill();
    }
    eyeGlow(-3.6, -46, 2, '#ff7a5c'); eyeGlow(3.6, -46, 2, '#ff7a5c');
    ctx.strokeStyle = '#5e2c3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -39, 4.4, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    // Sceptre of Cinders.
    ctx.strokeStyle = '#3a2430'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(22, -52); ctx.stroke();
    const flicker = 0.85 + 0.15 * Math.sin(t * 6.3);
    const glow = ctx.createRadialGradient(22, -60, 2, 22, -60, 22);
    glow.addColorStop(0, `rgba(255,130,70,${0.9 * flicker})`);
    glow.addColorStop(1, 'rgba(220,60,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-2, -84, 48, 48);
    ctx.fillStyle = '#ff9a5c';
    ctx.beginPath(); ctx.arc(22, -60, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe2b0';
    ctx.beginPath(); ctx.arc(22, -60, 2.8, 0, Math.PI * 2); ctx.fill();
  }
}

// ---- Effects ------------------------------------------------------------
export function drawEffects(ctx, view) {
  for (const p of view.particles || []) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const pr of view.projectiles || []) {
    const x = pr.x1 + (pr.x2 - pr.x1) * pr.k;
    const y = pr.y1 + (pr.y2 - pr.y1) * pr.k - Math.sin(pr.k * Math.PI) * 26;
    if (pr.kind === 'arrow') {
      const ang = Math.atan2(pr.y2 - pr.y1 - Math.cos(pr.k * Math.PI) * 26 * Math.PI / 8, pr.x2 - pr.x1);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#f2e6c9'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#e05252';
      ctx.beginPath();
      ctx.moveTo(-11, 0); ctx.lineTo(-17, -4); ctx.lineTo(-15, 0); ctx.lineTo(-17, 4);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 15);
      glow.addColorStop(0, pr.kind === 'heal' ? 'rgba(190,255,200,0.95)' : 'rgba(255,190,90,0.95)');
      glow.addColorStop(1, 'rgba(255,120,50,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 16, y - 16, 32, 32);
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const f of view.floaters || []) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = font(f.big ? 27 : 21, 900);
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(24,14,28,0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// Phase banner sweeping across the board.
export function drawBanner(ctx, banner) {
  if (!banner) return;
  const { text, sub, k, enemy } = banner; // k: 0..1 progress
  const alpha = k < 0.18 ? k / 0.18 : k > 0.8 ? (1 - k) / 0.2 : 1;
  const slide = (1 - Math.min(1, k * 3.2)) * -60;
  const bw = BOARD_W * TILE;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const y = BOARD_Y + 168;
  const grad = ctx.createLinearGradient(BOARD_X, 0, BOARD_X + bw, 0);
  grad.addColorStop(0, 'rgba(24,16,38,0)');
  grad.addColorStop(0.18, enemy ? 'rgba(74,24,30,0.92)' : 'rgba(30,42,66,0.92)');
  grad.addColorStop(0.82, enemy ? 'rgba(74,24,30,0.92)' : 'rgba(30,42,66,0.92)');
  grad.addColorStop(1, 'rgba(24,16,38,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(BOARD_X, y, bw, 92);
  ctx.fillStyle = enemy ? '#ff9a7a' : '#ffd97a';
  ctx.fillRect(BOARD_X + 60, y + 4, bw - 120, 2);
  ctx.fillRect(BOARD_X + 60, y + 86, bw - 120, 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e0';
  ctx.font = serif(44, 800);
  ctx.fillText(text, BOARD_X + bw / 2 + slide, y + 50);
  ctx.font = font(16, 700);
  ctx.fillStyle = enemy ? '#ffc4ae' : '#cfe0ff';
  ctx.fillText(sub, BOARD_X + bw / 2 + slide, y + 76);
  ctx.restore();
}
