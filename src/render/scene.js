// Scena dell'Arena: dimensioni, posizioni delle piattaforme, sfondo e disegno delle creature.
// Prospettiva "da showdown": la tua squadra in basso a sinistra (vista di schiena, più grande),
// gli avversari in alto a destra (di fronte, più piccoli perché lontani).

import { FORMS, BOSSES, ELEMENTS } from '../../data/creatures.js';
import { RULES } from '../../data/rules.js';
import { createRngState, rng } from '../sim/rng.js';
import { getSpriteCanvas, getFlashCanvas, shade, SPRITE_SIZE } from './sprites.js';

export const W = 960;
export const H = 540;
const LOW = 4; // lo sfondo è disegnato a 240x135 e ingrandito 4 volte: effetto pixel-art

// ───────── Posizioni ─────────

// Punto "ai piedi" della creatura nella cella (row, col) di un lato
export function slotPosition(side, row, col) {
  if (side === 'player') {
    return {
      x: 290 + (col - 1) * 120 + (row === 0 ? 70 : -70),
      y: 408 + (col - 1) * 16 + (row === 0 ? -44 : 44),
      scale: 3,
    };
  }
  return {
    x: 690 + (col - 1) * 92 + (row === 0 ? -52 : 52),
    y: 200 + (col - 1) * 12 + (row === 0 ? 32 : -32),
    scale: 2,
  };
}

export function allSlots(side) {
  const slots = [];
  for (let row = 0; row < RULES.grid.rows; row++) {
    for (let col = 0; col < RULES.grid.cols; col++) slots.push({ side, row, col, ...slotPosition(side, row, col) });
  }
  return slots;
}

// ───────── Temi (cambiano con il round) ─────────

const THEMES = {
  giorno: { sky: ['#4fa8ff', '#c4ebff'], hills: ['#7cc8a0', '#5aa97a'], ground: '#86cf6e', groundDark: '#6bb456', path: '#d9c48f', sun: '#fff3b0' },
  tramonto: { sky: ['#ff7a5c', '#ffd28a'], hills: ['#b06a62', '#8a4f55'], ground: '#b99a5e', groundDark: '#9a7c48', path: '#e0c08a', sun: '#fff0a0' },
  crepuscolo: { sky: ['#3f3a8a', '#e88fb2'], hills: ['#4d4382', '#3a3266'], ground: '#5f7a5c', groundDark: '#4b6248', path: '#9a8a8a', sun: '#ffd6e8' },
  notte: { sky: ['#0b0a24', '#2b2063'], hills: ['#211c48', '#171334'], ground: '#2e3d5e', groundDark: '#243049', path: '#4a5272', moon: '#eef0ff', stars: true },
};

export function themeForRound(round) {
  if (round >= RULES.bossRound) return 'notte';
  if (round === RULES.miniBossRound) return 'tramonto';
  if (round > RULES.miniBossRound) return 'crepuscolo';
  return 'giorno';
}

// ───────── Sfondo (disegnato una volta e messo in cache) ─────────

const bgCache = new Map();

function lowEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const half = rx * Math.sqrt(1 - dy * dy);
    ctx.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
  }
}

// x, y, scale sono in coordinate della scena (960x540); qui si disegna a 1/4 di risoluzione
function drawPlatformLow(ctx, x, y, scale, t) {
  const rx = (17 * scale) / LOW;
  const ry = rx * 0.3;
  x /= LOW;
  y /= LOW;
  lowEllipse(ctx, x, y + 1, rx + 1, ry + 1, shade(t.groundDark, -0.35));
  lowEllipse(ctx, x, y, rx, ry, shade(t.ground, 0.18));
  lowEllipse(ctx, x, y - 0.5, rx - 2, ry - 1.2, shade(t.ground, 0.3));
}

export function getBackground(themeId) {
  if (bgCache.has(themeId)) return bgCache.get(themeId);
  const t = THEMES[themeId];
  const w = W / LOW;
  const h = H / LOW;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const r = rng(createRngState(themeId.length * 7919));
  const horizon = 62;

  // Cielo a bande (gradiente "a gradini", tipico della pixel-art)
  const bands = 10;
  for (let i = 0; i < bands; i++) {
    const k = i / (bands - 1);
    ctx.fillStyle = mix(t.sky[0], t.sky[1], k);
    ctx.fillRect(0, Math.floor((i * horizon) / bands), w, Math.ceil(horizon / bands) + 1);
  }
  if (t.stars) {
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = r.chance(0.3) ? '#ffffff' : '#9a9ad8';
      ctx.fillRect(r.int(0, w), r.int(0, horizon - 10), 1, 1);
    }
  }
  if (t.sun) lowEllipse(ctx, 196, 20, 9, 9, t.sun);
  if (t.moon) {
    lowEllipse(ctx, 196, 20, 8, 8, t.moon);
    lowEllipse(ctx, 199, 18, 7, 7, t.sky[0]);
  }

  // Colline su due livelli
  t.hills.forEach((color, layer) => {
    ctx.fillStyle = color;
    const base = horizon - 14 + layer * 8;
    const amp = 8 - layer * 3;
    const phase = r.next() * 10;
    for (let x = 0; x < w; x++) {
      const y = base - Math.round(amp * (Math.sin(x / (18 + layer * 9) + phase) * 0.6 + Math.sin(x / 7 + phase * 2) * 0.15));
      ctx.fillRect(x, y, 1, h - y);
    }
  });

  // Terreno con righe di profondità
  ctx.fillStyle = t.ground;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = t.groundDark;
  for (let y = horizon + 3, gap = 3; y < h; y += gap, gap += 1) ctx.fillRect(0, y, w, 1);

  // Sentiero diagonale tra le due squadre
  for (let y = horizon; y < h; y++) {
    const k = (y - horizon) / (h - horizon);
    const cx = 175 - k * 105;
    const half = 10 + k * 26;
    ctx.fillStyle = (y % 4 === 0) ? shade(t.path, -0.08) : t.path;
    ctx.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
  }

  // Ciuffi d'erba
  for (let i = 0; i < 90; i++) {
    const x = r.int(0, w);
    const y = r.int(horizon + 2, h - 1);
    ctx.fillStyle = shade(t.groundDark, -0.1);
    ctx.fillRect(x, y, 1, 2);
    ctx.fillRect(x + 1, y + 1, 1, 1);
  }

  // Piattaforme
  [...allSlots('enemy'), ...allSlots('player')].forEach((s) => drawPlatformLow(ctx, s.x, s.y, s.scale, t));

  bgCache.set(themeId, canvas);
  return canvas;
}

function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round(((pa >> shift) & 255) * (1 - k) + ((pb >> shift) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function drawBackground(ctx, themeId) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(getBackground(themeId), 0, 0, W, H);
}

// ───────── Creature ─────────

export const unitDef = (u) => (u.bossId ? BOSSES[u.bossId] : FORMS[u.formId]);

// Scala del disegno: i boss sono più grandi
export function unitScale(u) {
  const base = slotPosition(u.side, u.row, u.col).scale;
  return Math.round(base * (unitDef(u).sprite.scale ?? 1));
}

// Rettangolo occupato dallo sprite (per i clic e per posizionare barre ed effetti)
export function unitRect(u) {
  const s = unitScale(u) * SPRITE_SIZE;
  const x = u.x + (u.offsetX ?? 0);
  const y = u.y + (u.offsetY ?? 0);
  return { x: x - s / 2, y: y - s + s * 0.08, w: s, h: s, cx: x, cy: y - s / 2 };
}

// Disegna una creatura con animazione "a riposo" (respiro e battito di ciglia).
// `time` in millisecondi; `u.flash` (0..1) = lampo bianco; `u.alpha` = trasparenza.
export function drawUnit(ctx, u, time) {
  const def = unitDef(u);
  const variant = u.side === 'player' ? 'back' : 'front';
  const phase = (u.phase ?? 0) * 1000;
  const breathing = u.alive === false ? 0 : Math.sin((time + phase) / 380) * 0.035;
  const blink = variant === 'front' && ((time + phase) % 3400) < 130;
  const r = unitRect(u);
  const sx = 1 + breathing;
  const sy = 1 - breathing;
  const w = r.w * sx;
  const h = r.h * sy;
  const x = r.cx - w / 2;
  const y = r.y + r.h - h;

  ctx.save();
  ctx.globalAlpha = u.alpha ?? 1;
  ctx.imageSmoothingEnabled = false;
  // ombra
  ctx.fillStyle = '#0005';
  ctx.beginPath();
  ctx.ellipse(r.cx, u.y + 2, r.w * 0.32, r.w * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  const sprite = getSpriteCanvas(def, blink ? 'blink' : variant);
  if (u.side === 'player') {
    // la tua squadra guarda verso destra: specchiamo lo sprite
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite, 0, 0, w, h);
    if (u.flash) { ctx.globalAlpha = (u.alpha ?? 1) * u.flash; ctx.drawImage(getFlashCanvas(def, variant), 0, 0, w, h); }
  } else {
    ctx.drawImage(sprite, x, y, w, h);
    if (u.flash) { ctx.globalAlpha = (u.alpha ?? 1) * u.flash; ctx.drawImage(getFlashCanvas(def, variant), x, y, w, h); }
  }
  ctx.restore();

  if (u.shield > 0 && u.alive !== false) {
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.sin(time / 200) * 0.08;
    ctx.strokeStyle = '#9fe0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(r.cx, r.cy + r.h * 0.08, r.w * 0.48, r.h * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Riquadro con nome, livello, barra HP (con "scia" del danno), scudo ed energia
export function drawUnitBar(ctx, u, { showEnergy = true } = {}) {
  if (u.alive === false) return;
  const r = unitRect(u);
  const bw = u.side === 'player' ? 112 : 96;
  const x = Math.round(r.cx - bw / 2);
  const y = Math.round(r.y - 24);
  const el = ELEMENTS[u.element];

  ctx.save();
  ctx.fillStyle = '#141022d0';
  ctx.fillRect(x - 3, y - 13, bw + 6, showEnergy ? 27 : 23);
  ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
  ctx.textBaseline = 'alphabetic';
  // a destra: elemento e livello; a sinistra il nome, accorciato se non c'è spazio
  const right = `${el?.icon ?? ''}${u.level ? ` ${u.level}` : ''}`;
  const room = bw - ctx.measureText(right).width - 6;
  let name = u.name;
  while (name.length > 3 && ctx.measureText(name).width > room) name = name.slice(0, -1);
  if (name !== u.name) name = `${name.slice(0, -1)}…`;
  ctx.fillStyle = u.side === 'player' ? '#7fd1ff' : '#ff9a9a';
  ctx.fillText(name, x, y - 2);
  ctx.textAlign = 'right';
  ctx.fillStyle = el?.color ?? '#fff';
  ctx.fillText(right, x + bw, y - 2);

  // HP
  const pct = Math.max(0, u.hp / u.maxHp);
  const ghost = Math.max(pct, (u.displayHp ?? u.hp) / u.maxHp);
  ctx.fillStyle = '#000';
  ctx.fillRect(x, y + 1, bw, 6);
  ctx.fillStyle = '#ffffffaa';
  ctx.fillRect(x, y + 1, Math.round(bw * ghost), 6);
  ctx.fillStyle = pct > 0.5 ? '#5be37a' : pct > 0.2 ? '#ffd23d' : '#ff5d6c';
  ctx.fillRect(x, y + 1, Math.round(bw * pct), 6);
  if (u.shield > 0) {
    ctx.fillStyle = '#9fe0ffcc';
    ctx.fillRect(x, y + 1, Math.min(bw, Math.round(bw * (u.shield / u.maxHp))), 2);
  }
  // Energia
  if (showEnergy) {
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y + 8, bw, 3);
    ctx.fillStyle = u.energy >= RULES.battle.energyMax ? '#fff27a' : '#c9a400';
    ctx.fillRect(x, y + 8, Math.round(bw * Math.min(1, (u.energy ?? 0) / RULES.battle.energyMax)), 3);
  }
  ctx.restore();
}
