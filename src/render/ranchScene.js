// Il Ranch come scena viva: un pascolo in pixel-art dove le creature passeggiano.
// Qui c'è solo grafica e input: le regole restano in src/sim/.
// La scena riceve la squadra con sync() e segnala i tocchi all'app tramite i callback.

import { FORMS, ELEMENTS } from '../../data/creatures.js';
import { getElement } from '../sim/creature.js';
import { createRngState, rng } from '../sim/rng.js';
import { artSize, drawCreature, drawEggArt, needs2DBreath } from './creatureArt.js';
import { Effects } from './effects.js';

export const RW = 960;
export const RH = 400;
const LOW = 4;
const SCALE = 3;
// lato del riquadro di una creatura nel pascolo (i modelli 3D sono un po' più piccoli dei vecchi sprite)
const actorSize = () => artSize() * SCALE * (needs2DBreath() ? 1 : 0.8);
const AREA = { minX: 70, maxX: 890, minY: 205, maxY: 385 }; // dove possono camminare (posizione dei piedi)

// ───────── Sfondo ─────────

let bgCanvas = null;

function lowEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const half = rx * Math.sqrt(1 - dy * dy);
    ctx.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
  }
}

function getPastureBackground() {
  if (bgCanvas) return bgCanvas;
  const w = RW / LOW;
  const h = RH / LOW;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const r = rng(createRngState(424242));

  // cielo
  const sky = ['#6cc0ff', '#86ccff', '#a2d8ff', '#bfe4ff', '#d6eeff'];
  sky.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(0, i * 6, w, 6); });
  // nuvole
  [[40, 8], [120, 5], [190, 10]].forEach(([x, y]) => {
    lowEllipse(ctx, x, y, 10, 3, '#ffffff');
    lowEllipse(ctx, x + 7, y - 2, 6, 3, '#ffffff');
  });
  // colline
  ctx.fillStyle = '#79c48a';
  for (let x = 0; x < w; x++) {
    const y = 30 - Math.round(Math.sin(x / 22) * 4 + Math.sin(x / 9) * 1.5);
    ctx.fillRect(x, y, 1, h - y);
  }
  // prato
  ctx.fillStyle = '#86cf6e';
  ctx.fillRect(0, 36, w, h - 36);
  ctx.fillStyle = '#7bc463';
  for (let y = 40, gap = 3; y < h; y += gap, gap += 1) ctx.fillRect(0, y, w, 1);

  // fienile a sinistra
  ctx.fillStyle = '#b8483a'; ctx.fillRect(10, 18, 30, 22);
  ctx.fillStyle = '#8f3328'; ctx.fillRect(10, 18, 30, 2);
  ctx.fillStyle = '#6e2a22';
  for (let i = 0; i < 9; i++) ctx.fillRect(10 + i, 18 - i, 30 - i * 2, 1); // tetto
  ctx.fillStyle = '#f4ead2'; ctx.fillRect(20, 27, 10, 13);
  ctx.fillStyle = '#b8483a'; ctx.fillRect(21, 28, 8, 12);
  ctx.fillStyle = '#f4ead2'; ctx.fillRect(21, 33, 8, 1); ctx.fillRect(24, 28, 1, 12);

  // albero a destra
  ctx.fillStyle = '#7a5230'; ctx.fillRect(214, 22, 4, 16);
  lowEllipse(ctx, 216, 18, 11, 9, '#3f9a4f');
  lowEllipse(ctx, 213, 15, 6, 5, '#5cb86a');

  // laghetto
  lowEllipse(ctx, 186, 44, 20, 5, '#4a90d9');
  lowEllipse(ctx, 183, 43, 12, 2.5, '#8fc8ff');

  // staccionata
  ctx.fillStyle = '#c9a26b';
  ctx.fillRect(0, 34, w, 1);
  ctx.fillRect(0, 37, w, 1);
  for (let x = 2; x < w; x += 8) { ctx.fillStyle = '#a8814e'; ctx.fillRect(x, 32, 2, 7); }

  // fiori ed erba
  const flowers = ['#ffffff', '#ffd23d', '#ff9ad5', '#b59cff'];
  for (let i = 0; i < 60; i++) {
    const x = r.int(0, w - 1);
    const y = r.int(42, h - 2);
    if (r.chance(0.35)) {
      ctx.fillStyle = r.pick(flowers);
      ctx.fillRect(x, y, 1, 1);
    } else {
      ctx.fillStyle = '#5fa84a';
      ctx.fillRect(x, y, 1, 2);
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  bgCanvas = c;
  return c;
}

// ───────── Scena ─────────

const rand = (a, b) => a + Math.random() * (b - a);

export class RanchScene {
  constructor(canvas, { onTap, onHover } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = { onTap, onHover };
    this.actors = new Map();
    this.fx = new Effects();
    this.selectedUid = null;
    this.targeting = false;   // un oggetto è in attesa: tutte le creature pulsano
    this.dropUid = null;      // creatura sotto l'oggetto trascinato
    this.dropGround = false;  // oggetto trascinato sul prato (uova)
    this.hoverUid = null;
    this.time = 0;
    this.last = null;
    this.raf = null;
    this.handlers = {
      pointermove: (e) => {
        const p = this.toScene(e.clientX, e.clientY);
        const uid = this.creatureAt(p.x, p.y);
        if (uid !== this.hoverUid) { this.hoverUid = uid; this.opts.onHover?.(uid); }
        this.canvas.style.cursor = uid || this.targeting ? 'pointer' : '';
      },
      pointerleave: () => { this.hoverUid = null; },
      click: (e) => {
        const p = this.toScene(e.clientX, e.clientY);
        this.opts.onTap?.(this.creatureAt(p.x, p.y), p);
      },
    };
  }

  // start/stop si possono chiamare più volte: la scena si ferma quando il Ranch non è visibile
  start() {
    if (this.running) return;
    this.running = true;
    this.last = null;
    for (const [ev, fn] of Object.entries(this.handlers)) this.canvas.addEventListener(ev, fn);
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);
    for (const [ev, fn] of Object.entries(this.handlers)) this.canvas.removeEventListener(ev, fn);
  }

  // ───────── Coordinate e selezione ─────────

  toScene(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * RW, y: ((clientY - r.top) / r.height) * RH };
  }

  isInside(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  }

  creatureAt(x, y) {
    const size = actorSize();
    const hit = [...this.actors.values()]
      .filter((a) => !a.leaving)
      .sort((a, b) => b.y - a.y)
      .find((a) => Math.abs(x - a.x) < size * 0.4 && y < a.y + 6 && y > a.y - size * 0.85 + a.jump);
    return hit?.uid ?? null;
  }

  // ───────── Sincronizzazione con la squadra ─────────

  sync(team, { selectedUid = null, targeting = false } = {}) {
    this.selectedUid = selectedUid;
    this.targeting = targeting;
    const uids = new Set(team.map((c) => c.uid));
    for (const c of team) {
      let a = this.actors.get(c.uid);
      if (!a) {
        a = this.spawn(c.uid, rand(AREA.minX + 60, AREA.maxX - 60), rand(AREA.minY + 20, AREA.maxY));
      }
      a.creature = c;
      if (!a.evolving) a.formId = c.formId;
    }
    // creature sparite (fuse in un'altra): nuvoletta e via
    for (const a of this.actors.values()) {
      if (!uids.has(a.uid) && !a.leaving) {
        a.leaving = true;
        this.fx.burst(a.x, a.y - 40, 'poof', 24);
      }
    }
    for (const [uid, a] of this.actors) if (a.leaving) this.actors.delete(uid);
  }

  spawn(uid, x, y) {
    const a = { uid, x, y, tx: x, ty: y, wait: rand(300, 2000), dir: Math.random() < 0.5 ? -1 : 1, phase: rand(0, 10), jump: 0, jumpT: 0, flash: 0 };
    this.actors.set(uid, a);
    return a;
  }

  // ───────── Reazioni (chiamate dall'app dopo un'azione riuscita) ─────────

  pointFor(uid) {
    const a = this.actors.get(uid);
    return a ? { x: a.x, y: a.y - actorSize() * 0.45 } : { x: RW / 2, y: RH / 2 };
  }

  hop(uid, height = 26) {
    const a = this.actors.get(uid);
    if (a) { a.jumpT = 1; a.jumpH = height; }
  }

  feed(uid, element, text = '+1 Lv') {
    const p = this.pointFor(uid);
    this.hop(uid);
    this.fx.burst(p.x, p.y, element, 18);
    this.fx.floatText(p.x, p.y - 30, text, { color: ELEMENTS[element]?.color ?? '#fff', size: 20 });
  }

  mutate(uid, icon) {
    const p = this.pointFor(uid);
    this.hop(uid, 18);
    this.fx.burst(p.x, p.y, 'spark', 22);
    this.fx.floatText(p.x, p.y - 30, icon, { size: 30, life: 1100 });
  }

  // L'uovo compare (dove è stato lasciato), dondola e si schiude
  hatch(uid, formId, at = null) {
    const x = at ? Math.max(AREA.minX, Math.min(AREA.maxX, at.x)) : rand(AREA.minX + 60, AREA.maxX - 60);
    const y = at ? Math.max(AREA.minY, Math.min(AREA.maxY, at.y + 40)) : rand(AREA.minY + 20, AREA.maxY);
    const a = this.spawn(uid, x, y);
    a.formId = formId;
    a.egg = { t: 0, duration: 1400 };
    a.wait = 2500;
  }

  // Lampeggia alternando vecchia e nuova forma, poi esplode di luce
  evolve(uid, fromId, toId) {
    const a = this.actors.get(uid);
    if (!a) return;
    a.evolving = { t: 0, duration: 1600, from: fromId, to: toId };
    a.formId = fromId;
    a.wait = 2200;
    a.tx = a.x;
    a.ty = a.y;
  }

  // ───────── Ciclo ─────────

  frame = (now) => {
    const dt = this.last == null ? 16 : Math.min(50, now - this.last);
    this.last = now;
    this.time += dt;
    this.update(dt);
    this.fx.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  update(dt) {
    for (const a of this.actors.values()) {
      a.flash = Math.max(0, a.flash - dt / 250);
      if (a.jumpT > 0) {
        a.jumpT = Math.max(0, a.jumpT - dt / 450);
        a.jump = Math.sin((1 - a.jumpT) * Math.PI) * (a.jumpH ?? 26);
      } else {
        a.jump = 0;
      }

      if (a.egg) {
        a.egg.t += dt;
        if (a.egg.t >= a.egg.duration) {
          a.egg = null;
          a.flash = 1;
          this.fx.burst(a.x, a.y - 40, 'spark', 30);
          this.fx.burst(a.x, a.y - 30, 'poof', 12);
          this.fx.floatText(a.x, a.y - 100, '🐣', { size: 34, life: 1200 });
          this.hop(a.uid, 30);
        }
        continue;
      }

      if (a.evolving) {
        const ev = a.evolving;
        ev.t += dt;
        const k = ev.t / ev.duration;
        // alterna le due forme sempre più velocemente
        const freq = 4 + k * 22;
        a.formId = Math.sin(ev.t / 1000 * freq * Math.PI) > 0 ? ev.from : ev.to;
        a.flash = 0.35 + 0.35 * Math.sin(ev.t / 60);
        if (ev.t >= ev.duration) {
          a.evolving = null;
          a.formId = ev.to;
          a.flash = 1;
          const el = FORMS[ev.to].element;
          this.fx.flash(0.5);
          this.fx.burst(a.x, a.y - 50, el, 40);
          this.fx.burst(a.x, a.y - 50, 'spark', 20);
          this.fx.banner(`✨ ${FORMS[ev.from].name} → ${FORMS[ev.to].name}`, { color: ELEMENTS[el].color, life: 2200 });
          this.hop(a.uid, 34);
        }
        continue;
      }

      // passeggiata: punta un obiettivo, cammina, si ferma un po', ricomincia
      if (a.wait > 0) {
        a.wait -= dt;
        if (a.wait <= 0) {
          a.tx = rand(AREA.minX, AREA.maxX);
          a.ty = rand(AREA.minY, AREA.maxY);
        }
        continue;
      }
      const dx = a.tx - a.x;
      const dy = a.ty - a.y;
      const dist = Math.hypot(dx, dy);
      const speed = 0.045;
      if (dist < 2) {
        a.wait = rand(1200, 4000);
      } else {
        a.x += (dx / dist) * speed * dt;
        a.y += (dy / dist) * speed * dt * 0.7;
        if (Math.abs(dx) > 1) a.dir = Math.sign(dx);
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getPastureBackground(), 0, 0, RW, RH);

    if (this.dropGround) {
      ctx.save();
      ctx.strokeStyle = '#ffcf4a';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(AREA.minX - 40, AREA.minY - 60, AREA.maxX - AREA.minX + 80, AREA.maxY - AREA.minY + 75);
      ctx.restore();
    }

    const size = actorSize();
    const sorted = [...this.actors.values()].sort((a, b) => a.y - b.y);
    for (const a of sorted) {
      const walking = a.wait <= 0 && !a.egg && !a.evolving;
      const bob = walking ? Math.abs(Math.sin(this.time / 110 + a.phase)) * 5 : 0;
      const breath = walking || !needs2DBreath() ? 0 : Math.sin(this.time / 380 + a.phase) * 0.035;
      const w = size * (1 + breath);
      const h = size * (1 - breath);
      const x = a.x - w / 2;
      const y = a.y - h - a.jump - bob + size * 0.08;

      // anello: selezionata / bersaglio possibile / sotto l'oggetto trascinato
      const ring = a.uid === this.dropUid ? '#ffcf4a' : a.uid === this.selectedUid ? '#ffffff' : null;
      const pulse = this.targeting && !ring;
      ctx.save();
      ctx.fillStyle = '#0004';
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 2, size * 0.32, size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      if (ring || pulse) {
        ctx.globalAlpha = pulse ? 0.45 + Math.sin(this.time / 160) * 0.3 : 1;
        ctx.strokeStyle = ring ?? '#ffcf4a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(a.x, a.y + 2, size * 0.42, size * 0.13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      if (a.egg) {
        // uovo che dondola sempre di più prima di schiudersi
        const k = a.egg.t / a.egg.duration;
        const wobble = Math.sin(a.egg.t / (90 - k * 50)) * (0.08 + k * 0.25);
        ctx.translate(a.x, a.y);
        ctx.rotate(wobble);
        drawEggArt(ctx, a.formId, { x: -size / 2, y: -size + size * 0.08, w: size, h: size });
        ctx.restore();
        continue;
      }
      const def = FORMS[a.formId];
      const blink = ((this.time + a.phase * 1000) % 3600) < 130;
      // il modello di fronte guarda a sinistra: se cammina verso destra lo specchiamo
      drawCreature(ctx, def, { x, y, w, h, view: 'front', t: this.time + a.phase * 1000, mirror: a.dir > 0, pixelMirror: a.dir < 0, flash: a.flash, blink });
      ctx.restore();
    }

    // etichetta sopra la creatura indicata (passaggio mouse o selezione)
    const labelUid = this.dropUid ?? this.hoverUid;
    const la = labelUid && this.actors.get(labelUid);
    if (la && !la.egg && la.creature) {
      const c = la.creature;
      const el = ELEMENTS[getElement(c)];
      const text = `${FORMS[la.formId].name}  Lv ${c.level}`;
      ctx.save();
      ctx.font = 'bold 13px ui-monospace, Consolas, monospace';
      const tw = ctx.measureText(text).width + 26;
      const lx = Math.round(la.x - tw / 2);
      const ly = Math.round(la.y - size - 18 - la.jump);
      ctx.fillStyle = '#141022e0';
      ctx.fillRect(lx, ly - 15, tw, 21);
      ctx.fillStyle = el.color;
      ctx.fillRect(lx, ly - 15, 4, 21);
      ctx.fillStyle = '#fff';
      ctx.fillText(text, lx + 10, ly);
      ctx.fillText(el.icon, lx + tw - 18, ly);
      ctx.restore();
    }

    this.fx.draw(ctx, RW, RH, this.time);
  }
}

