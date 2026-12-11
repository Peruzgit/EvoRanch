// Schieramento prima della battaglia: la scena dell'Arena con gli avversari già visibili.
// Le tue creature si spostano:
//   - trascinandole su una piattaforma (mouse o dito), oppure
//   - toccando una creatura e poi una piattaforma.
// Se la piattaforma è occupata, le due creature si scambiano di posto.

import { battleStats, getElement, getName } from '../sim/creature.js';
import { W, H, drawBackground, drawUnit, drawUnitBar, slotPosition, allSlots, unitRect } from './scene.js';

const ROW_COLORS = ['#ff9a3d', '#5ab4ff']; // Prima Linea / Seconda Linea

function makeUnit(c, side, pos) {
  const s = battleStats(c);
  return {
    id: `${side}:${c.uid}`, side, uid: c.uid, creature: c,
    name: getName(c), formId: c.formId ?? null, bossId: c.bossId ?? null, level: c.level,
    element: getElement(c), hp: s.maxHp, maxHp: s.maxHp, shield: 0, energy: 0, alive: true,
    row: pos.row, col: pos.col, ...slotPosition(side, pos.row, pos.col),
    offsetX: 0, offsetY: 0, alpha: 1, phase: Math.random() * 10,
  };
}

export class FormationView {
  constructor(canvas, { run, theme, onMove, onHover }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.run = run;
    this.theme = theme;
    this.opts = { onMove, onHover };
    const enemy = run.upcoming.enemy;
    this.enemies = enemy.team.map((c) => makeUnit(c, 'enemy', enemy.formation[c.uid]));
    this.players = [];
    this.sync();
    this.drag = null;     // { unit, x, y, moved }
    this.selected = null; // creatura selezionata con un tocco
    this.hovered = null;
    this.time = 0;
    this.last = null;
    this.raf = null;
    this.handlers = {
      pointerdown: (e) => this.onDown(e),
      pointermove: (e) => this.onMovePointer(e),
      pointerup: (e) => this.onUp(e),
      pointerleave: () => this.setHover(null),
    };
  }

  // Ricostruisce le posizioni dalla formazione salvata nella run
  sync() {
    const old = new Map(this.players.map((u) => [u.uid, u]));
    this.players = this.run.team
      .filter((c) => this.run.formation[c.uid])
      .map((c) => {
        const u = makeUnit(c, 'player', this.run.formation[c.uid]);
        if (old.has(c.uid)) u.phase = old.get(c.uid).phase;
        return u;
      });
  }

  start() {
    this.canvas.style.touchAction = 'none'; // durante lo schieramento il dito trascina, non scorre la pagina
    for (const [ev, fn] of Object.entries(this.handlers)) this.canvas.addEventListener(ev, fn);
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    for (const [ev, fn] of Object.entries(this.handlers)) this.canvas.removeEventListener(ev, fn);
    this.canvas.style.touchAction = '';
    this.canvas.style.cursor = '';
  }

  // ───────── Input ─────────

  toScene(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  unitAt(x, y, list) {
    // dal più "vicino" (disegnato sopra) al più lontano
    return [...list].sort((a, b) => b.y - a.y).find((u) => {
      const r = unitRect(u);
      return x >= r.x + r.w * 0.15 && x <= r.x + r.w * 0.85 && y >= r.y + r.h * 0.2 && y <= r.y + r.h;
    }) ?? null;
  }

  slotAt(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of allSlots('player')) {
      const d = Math.hypot((x - s.x) / 1.6, y - (s.y - 20));
      if (d < bestD) { bestD = d; best = s; }
    }
    return bestD < 60 ? best : null;
  }

  setHover(u) {
    if (u === this.hovered) return;
    this.hovered = u;
    this.opts.onHover?.(u);
  }

  onDown(e) {
    const p = this.toScene(e);
    const u = this.unitAt(p.x, p.y, this.players);
    if (u) {
      this.drag = { unit: u, x: p.x, y: p.y, startX: p.x, startY: p.y, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
      this.setHover(u);
    }
  }

  onMovePointer(e) {
    const p = this.toScene(e);
    if (this.drag) {
      this.drag.x = p.x;
      this.drag.y = p.y;
      if (Math.hypot(p.x - this.drag.startX, p.y - this.drag.startY) > 8) this.drag.moved = true;
      return;
    }
    const u = this.unitAt(p.x, p.y, [...this.players, ...this.enemies]);
    this.setHover(u);
    this.canvas.style.cursor = u?.side === 'player' ? 'grab' : this.selected && this.slotAt(p.x, p.y) ? 'pointer' : '';
  }

  onUp(e) {
    const p = this.toScene(e);
    if (this.drag) {
      const { unit, moved } = this.drag;
      this.drag = null;
      if (moved) {
        const slot = this.slotAt(p.x, p.y);
        if (slot) this.moveTo(unit, slot);
        this.selected = null;
      } else {
        // tocco senza trascinare: seleziona / deseleziona
        this.selected = this.selected === unit.uid ? null : unit.uid;
      }
      return;
    }
    // tocco su una piattaforma con una creatura selezionata
    const slot = this.slotAt(p.x, p.y);
    if (this.selected && slot) {
      this.moveTo(this.players.find((u) => u.uid === this.selected), slot);
      this.selected = null;
    } else {
      const u = this.unitAt(p.x, p.y, this.enemies);
      this.setHover(u);
    }
  }

  moveTo(unit, slot) {
    if (!unit || (unit.row === slot.row && unit.col === slot.col)) return;
    this.opts.onMove?.(unit.uid, slot.row, slot.col);
    this.sync();
  }

  // ───────── Disegno ─────────

  frame = (now) => {
    const dt = this.last == null ? 16 : Math.min(50, now - this.last);
    this.last = now;
    this.time += dt;
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  draw() {
    const ctx = this.ctx;
    drawBackground(ctx, this.theme);

    // anelli colorati sulle piattaforme del giocatore: arancio = Prima Linea, azzurro = Seconda Linea
    const target = this.drag?.moved ? this.slotAt(this.drag.x, this.drag.y) : null;
    for (const s of allSlots('player')) {
      const isTarget = target && target.row === s.row && target.col === s.col;
      ctx.save();
      ctx.globalAlpha = isTarget ? 1 : this.drag || this.selected ? 0.75 : 0.5;
      ctx.strokeStyle = ROW_COLORS[s.row];
      ctx.lineWidth = isTarget ? 5 : 3;
      ctx.setLineDash(isTarget ? [] : [8, 6]);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 17 * s.scale, 17 * s.scale * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const dragging = this.drag?.moved ? this.drag.unit : null;
    const all = [...this.enemies, ...this.players].filter((u) => u !== dragging).sort((a, b) => a.y - b.y);
    for (const u of all) {
      if (u.uid === this.selected && u.side === 'player') {
        ctx.save();
        ctx.strokeStyle = '#ffcf4a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(u.x, u.y, 46, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawUnit(ctx, u, this.time);
    }
    for (const u of all) drawUnitBar(ctx, u, { showEnergy: false });

    if (dragging) {
      const ghost = { ...dragging, x: this.drag.x, y: this.drag.y + 40, alpha: 0.85 };
      drawUnit(ctx, ghost, this.time);
    }

    // etichette
    ctx.save();
    ctx.font = 'bold 14px ui-monospace, Consolas, monospace';
    ctx.fillStyle = '#ffffffcc';
    ctx.strokeStyle = '#141022';
    ctx.lineWidth = 4;
    ctx.strokeText('LA TUA SQUADRA', 24, H - 18);
    ctx.fillText('LA TUA SQUADRA', 24, H - 18);
    ctx.textAlign = 'right';
    ctx.strokeText('AVVERSARI', W - 24, 30);
    ctx.fillText('AVVERSARI', W - 24, 30);
    ctx.restore();
  }
}
