// Sprite pixel-art generati proceduralmente: nessuna immagine esterna.
// Ogni creatura viene disegnata su una griglia 32x32 partendo dalla descrizione `sprite` nei dati
// (forma, colori, decorazioni). Il risultato è messo in cache e ingrandito via CSS
// con `image-rendering: pixelated`, così resta nitido.

import { FORMS } from '../../data/creatures.js';

const N = 32;
const OUTLINE = '#141022';
const cache = new Map();

// ───────── Colori ─────────

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// amt > 0 schiarisce, amt < 0 scurisce (da -1 a 1)
export function shade(hex, amt) {
  const rgb = hexToRgb(hex).map((v) => (amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)));
  return '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}

// ───────── Griglia di pixel ─────────

function createGrid() {
  const px = new Array(N * N).fill(null);
  const inside = (x, y) => x >= 0 && x < N && y >= 0 && y < N;
  const g = {
    px,
    set(x, y, c) {
      x = Math.floor(x); y = Math.floor(y);
      if (inside(x, y)) px[y * N + x] = c;
    },
    get(x, y) {
      x = Math.floor(x); y = Math.floor(y);
      return inside(x, y) ? px[y * N + x] : null;
    },
    // `color` può essere una stringa o una funzione (x, y, nx, ny) → colore, con nx/ny in [-1, 1]
    ellipse(cx, cy, rx, ry, color) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const nx = (x + 0.5 - cx) / rx;
          const ny = (y + 0.5 - cy) / ry;
          if (nx * nx + ny * ny <= 1) g.set(x, y, typeof color === 'function' ? color(x, y, nx, ny) : color);
        }
      }
    },
    rect(x, y, w, h, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, c);
    },
    tri(ax, ay, bx, by, cx, cy, c) {
      const minX = Math.floor(Math.min(ax, bx, cx));
      const maxX = Math.ceil(Math.max(ax, bx, cx));
      const minY = Math.floor(Math.min(ay, by, cy));
      const maxY = Math.ceil(Math.max(ay, by, cy));
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const px0 = x + 0.5;
          const py0 = y + 0.5;
          const w0 = (bx - px0) * (cy - py0) - (by - py0) * (cx - px0);
          const w1 = (cx - px0) * (ay - py0) - (cy - py0) * (ax - px0);
          const w2 = (ax - px0) * (by - py0) - (ay - py0) * (bx - px0);
          if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) g.set(x, y, c);
        }
      }
    },
    line(x0, y0, x1, y1, c) {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= steps; i++) g.set(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, c);
    },
  };
  return g;
}

// Contorno scuro attorno a tutto ciò che è stato disegnato
function outline(g) {
  const copy = [...g.px];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (copy[y * N + x]) continue;
      const touches = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const xx = x + dx;
        const yy = y + dy;
        return xx >= 0 && xx < N && yy >= 0 && yy < N && copy[yy * N + xx];
      });
      if (touches) g.px[y * N + x] = OUTLINE;
    }
  }
}

// ───────── Creature ─────────

// opts.back = vista di schiena (senza faccia) · opts.blink = occhi chiusi
function drawCreature(g, def, opts = {}) {
  const { shape, color, accent, extras = [] } = def.sprite;
  const has = (e) => extras.includes(e);
  const stage = def.boss ? 2 : def.stage;
  const s = [0.78, 0.9, 1.0][stage]; // le forme evolute sono più grandi
  const cx = 16;

  let rx, ry, cy;
  if (shape === 'blob') { rx = 12 * s; ry = 9.5 * s; cy = 29 - ry; }
  else if (shape === 'sprout') { rx = 8.5 * s; ry = 8.5 * s; cy = 29 - ry; }
  else { rx = 9.5 * s; ry = 7.5 * s; cy = 28.5 - ry; }
  const top = cy - ry;

  // — Dietro al corpo —
  if (has('petals')) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.ellipse(cx + Math.cos(a) * rx * 0.95, cy - 1 + Math.sin(a) * ry * 0.95, 3, 3, shade(color, 0.3));
    }
  }
  if (has('fins')) {
    g.tri(cx - rx + 2, cy - 1, cx - rx - 5, cy - 7, cx - rx - 3, cy + 4, accent);
    g.tri(cx + rx - 2, cy - 1, cx + rx + 5, cy - 7, cx + rx + 3, cy + 4, accent);
  }
  if (has('lotus')) {
    g.ellipse(cx - rx + 1, cy + ry - 2, 4, 2.2, '#ff9ad5');
    g.ellipse(cx + rx - 1, cy + ry - 2, 4, 2.2, '#ff9ad5');
  }
  if (has('thorns')) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      g.tri(
        cx + Math.cos(a - 0.25) * (rx - 1), cy + Math.sin(a - 0.25) * (ry - 1),
        cx + Math.cos(a + 0.25) * (rx - 1), cy + Math.sin(a + 0.25) * (ry - 1),
        cx + Math.cos(a) * (rx + 3), cy + Math.sin(a) * (ry + 3),
        shade(accent, -0.2),
      );
    }
  }
  if (shape === 'critter') {
    // orecchie e coda
    g.tri(cx - rx * 0.8, top + 3, cx - rx * 0.5, top - 5, cx - rx * 0.1, top + 2, color);
    g.tri(cx + rx * 0.1, top + 2, cx + rx * 0.5, top - 5, cx + rx * 0.8, top + 3, color);
    g.tri(cx - rx * 0.62, top + 2, cx - rx * 0.5, top - 2, cx - rx * 0.32, top + 2, '#ffb3c7');
    g.tri(cx + rx * 0.32, top + 2, cx + rx * 0.5, top - 2, cx + rx * 0.62, top + 2, '#ffb3c7');
    g.tri(cx + rx - 2, cy + 1, cx + rx + 5, cy - 7, cx + rx + 2, cy + 3, accent);
  }
  if (shape === 'sprout') {
    g.rect(cx - 1, top - 4, 2, 5, shade(accent, -0.2));
    g.ellipse(cx - 3, top - 4, 3, 1.6, '#5fd36a');
    g.ellipse(cx + 3, top - 5, 3, 1.6, '#5fd36a');
  }

  // — Corpo con luce in alto a sinistra e ombra in basso —
  g.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    if (nx + ny < -0.85) return shade(color, 0.35);
    if (ny > 0.55 || nx + ny > 1.05) return accent;
    return color;
  });
  g.set(cx - rx * 0.5, cy - ry * 0.55, '#ffffff');

  if (has('shell')) {
    for (let y = Math.floor(top + 2); y < cy + 1; y += 3) {
      for (let x = Math.floor(cx - rx * 0.8); x <= cx + rx * 0.8; x++) {
        if (g.get(x, y)) g.set(x, y, shade(accent, 0.15));
      }
    }
  }

  // — Faccia (non visibile di schiena) —
  const ey = Math.round(cy - ry * 0.1);
  const eyeColor = def.boss ? '#ff4040' : '#ffffff';
  const exL = Math.round(cx - rx * 0.42) - 1;
  const exR = Math.round(cx + rx * 0.42) - 1;
  if (opts.back) {
    // di schiena: solo un riflesso più scuro sulla nuca
    g.rect(cx - 2, ey, 4, 1, shade(color, -0.15));
  } else if (opts.blink) {
    g.rect(exL, ey + 1, 2, 1, OUTLINE);
    g.rect(exR, ey + 1, 2, 1, OUTLINE);
    g.rect(cx - 1, ey + 3, 2, 1, OUTLINE);
  } else {
    g.rect(exL, ey - 1, 2, 3, eyeColor);
    g.rect(exR, ey - 1, 2, 3, eyeColor);
    g.rect(exL + 1, ey, 1, 2, OUTLINE);
    g.rect(exR, ey, 1, 2, OUTLINE);
    g.rect(cx - 1, ey + 3, 2, 1, OUTLINE);
  }

  // — Davanti al corpo —
  if (has('leaves')) {
    const dx = shape === 'sprout' ? 6 : 3;
    g.ellipse(cx - dx, top - (shape === 'sprout' ? 2 : 0), 3.2, 1.6, '#3fae4f');
    g.ellipse(cx + dx - 1, top - (shape === 'sprout' ? 3 : 1), 3.2, 1.6, '#5fd36a');
  }
  if (has('horns')) {
    g.tri(cx - rx * 0.6, top + 3, cx - rx * 0.75 - 2, top - 5, cx - rx * 0.3, top + 2, '#efe6d2');
    g.tri(cx + rx * 0.3, top + 2, cx + rx * 0.75 + 2, top - 5, cx + rx * 0.6, top + 3, '#efe6d2');
  }
  if (has('flame')) {
    g.tri(cx - 5, top + 2, cx - 1, top - 8, cx + 5, top + 2, '#ff8a2a');
    g.tri(cx - 3, top + 2, cx + 1, top - 4, cx + 3, top + 2, '#ffd23d');
  }
  if (has('crown')) {
    const y0 = Math.round(top - 3);
    g.rect(cx - 4, y0, 9, 3, '#ffcf4a');
    [cx - 4, cx, cx + 4].forEach((x) => g.rect(x, y0 - 2, 1, 2, '#ffcf4a'));
    g.set(cx, y0 + 1, '#ff5d6c');
  }
  if (has('spark')) {
    const zig = (sx, dir) => {
      const pts = [[sx, cy - 9], [sx + 2 * dir, cy - 6], [sx, cy - 6], [sx + 2 * dir, cy - 3]];
      for (let i = 0; i < pts.length - 1; i++) g.line(...pts[i], ...pts[i + 1], '#fff27a');
    };
    zig(cx + rx + 1, 1);
    zig(cx - rx - 2, -1);
  }
}

function drawEgg(g, formId) {
  const { color, accent } = FORMS[formId].sprite;
  g.ellipse(16, 18, 8.5, 11, (x, y, nx, ny) => {
    if (nx + ny < -0.8) return '#fffaf0';
    if (ny > 0.6 || nx + ny > 1.0) return '#d8cbb0';
    return '#f4ead2';
  });
  // macchie del colore della specie contenuta
  [[13, 12, 2.2], [19, 16, 2.6], [14, 22, 2], [20, 24, 1.6]].forEach(([x, y, r], i) => {
    g.ellipse(x, y, r, r, i % 2 ? accent : color);
  });
}

// ───────── Rendering e cache ─────────

function gridToCanvas(g) {
  const canvas = document.createElement('canvas');
  canvas.width = N;
  canvas.height = N;
  const ctx = canvas.getContext('2d');
  g.px.forEach((c, i) => {
    if (!c) return;
    ctx.fillStyle = c;
    ctx.fillRect(i % N, Math.floor(i / N), 1, 1);
  });
  return canvas;
}

function cached(key, draw) {
  if (!cache.has(key)) {
    const g = createGrid();
    draw(g);
    outline(g);
    const canvas = gridToCanvas(g);
    cache.set(key, { canvas, url: canvas.toDataURL() });
  }
  return cache.get(key);
}

// `def` = una forma (FORMS[...]) o un boss (BOSSES[...])
// `variant` = 'front' (default) | 'back' (di schiena) | 'blink' (occhi chiusi)
const VARIANT_OPTS = { front: {}, back: { back: true }, blink: { blink: true } };
export const getSpriteCanvas = (def, variant = 'front') =>
  cached(`c:${def.id}:${variant}`, (g) => drawCreature(g, def, VARIANT_OPTS[variant])).canvas;
export const getSpriteUrl = (def, variant = 'front') =>
  cached(`c:${def.id}:${variant}`, (g) => drawCreature(g, def, VARIANT_OPTS[variant])).url;

// Sagoma bianca della creatura: si disegna sopra lo sprite per il "lampo" quando viene colpita
const flashCache = new Map();
export function getFlashCanvas(def, variant = 'front') {
  const key = `${def.id}:${variant}`;
  if (!flashCache.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = N;
    canvas.height = N;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(getSpriteCanvas(def, variant), 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, N, N);
    flashCache.set(key, canvas);
  }
  return flashCache.get(key);
}

export const SPRITE_SIZE = N;
export const getEggUrl = (formId) => cached(`egg:${formId}`, (g) => drawEgg(g, formId)).url;
export const getEggCanvas = (formId) => cached(`egg:${formId}`, (g) => drawEgg(g, formId)).canvas;

export function spriteImg(def, cls = '') {
  return `<img class="sprite ${cls}" src="${getSpriteUrl(def)}" alt="${def.name}" width="${N}" height="${N}">`;
}

export function eggImg(formId, cls = '') {
  return `<img class="sprite ${cls}" src="${getEggUrl(formId)}" alt="Uovo di ${FORMS[formId].name}" width="${N}" height="${N}">`;
}
