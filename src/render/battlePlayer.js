// Riproduce una battaglia già calcolata (src/sim/battle.js) come animazione su canvas.
//
// Ogni evento diventa una "clip" con una durata. Ogni clip ha:
//   impactAt  → momento (0..1) in cui l'evento "accade" (es. il colpo arriva e la barra HP scende)
//   update(p) → animazione in corso (p da 0 a 1)
//   impact()  → applica l'effetto allo stato visivo (HP, scudo, energia) e lancia gli effetti
//   finish()  → pulizia a fine clip
// La grafica non decide niente: mostra soltanto quello che la simulazione ha già stabilito.

import { ARCHETYPES, ELEMENTS } from '../../data/creatures.js';
import { SYNERGIES } from '../../data/synergies.js';
import { RULES } from '../../data/rules.js';
import { W, H, drawBackground, drawUnit, drawUnitBar, slotPosition, unitRect } from './scene.js';
import { Effects } from './effects.js';

const B = RULES.battle;
const DURATION = {
  intro: 900, synergy: 1000, aoe: 900, shield: 450, heal: 350, ability: 600,
  attack: 650, ranged: 750, reflect: 450, phase2: 1400, fatigue: 1000, death: 650, end: 500,
};
const ELEMENT_COLORS = { fuoco: '#ff8a3d', acqua: '#5ab4ff', natura: '#6be38a', elettro: '#fff27a' };
const abilityName = (id) => Object.values(ARCHETYPES).find((a) => a.ability.id === id)?.ability.name ?? id;
const easeOut = (k) => 1 - (1 - k) * (1 - k);

export class BattlePlayer {
  constructor(canvas, result, { theme, formatEvent, onMessage, onEnd }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.result = result;
    this.theme = theme;
    this.opts = { formatEvent, onMessage, onEnd };
    this.units = result.initialUnits.map((u) => ({
      ...u, ...slotPosition(u.side, u.row, u.col),
      displayHp: u.hp, offsetX: 0, offsetY: 0, flash: 0, alpha: 1, phase: Math.random() * 10,
    }));
    this.byId = new Map(this.units.map((u) => [u.id, u]));
    this.fx = new Effects();
    this.abilityStep = new Map(); // id unità → step in cui ha usato l'abilità (quegli attacchi non danno energia)
    this.projectile = null;
    this.queue = [this.introClip(), ...result.events.map((e) => this.makeClip(e))];
    this.clip = null;
    this.speed = 1;
    this.time = 0;
    this.ended = false;
    this.raf = null;
    this.last = null;
  }

  // ───────── Controllo ─────────

  start() {
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  // Salta alla fine: applica subito tutti gli eventi rimanenti, senza animazioni
  skip() {
    if (this.ended) return;
    const rest = this.clip ? [this.clip, ...this.queue] : [...this.queue];
    this.clip = null;
    this.queue = [];
    for (const c of rest) {
      if (!c.begun && c.message) this.opts.onMessage?.(c.message);
      c.begun = true;
      if (!c.impacted) { c.impacted = true; c.impact?.(); }
      c.update?.(1);
      c.finish?.();
    }
    this.fx.clear();
    if (this.finalBanner) this.fx.banner(...this.finalBanner);
    this.projectile = null;
    for (const u of this.units) {
      u.offsetX = 0;
      u.offsetY = 0;
      u.flash = 0;
      u.displayHp = u.hp;
      if (u.alive === false) u.alpha = 0;
    }
  }

  // ───────── Ciclo di animazione ─────────

  frame = (now) => {
    const realDt = this.last == null ? 16 : Math.min(50, now - this.last);
    this.last = now;
    const dt = realDt * this.speed;
    this.time += realDt;
    if (!this.ended) this.advance(dt);
    this.fx.update(dt);
    for (const u of this.units) {
      u.flash = Math.max(0, u.flash - dt / 180);
      // la "scia" bianca della barra HP rincorre il valore vero
      if (u.displayHp > u.hp) u.displayHp = Math.max(u.hp, u.displayHp - u.maxHp * 0.0012 * dt);
      else u.displayHp = u.hp;
    }
    if (this.projectile) this.fx.trail(this.projectile.x, this.projectile.y, this.projectile.kind);
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  advance(dt) {
    let remaining = dt;
    while (remaining > 0 && !this.ended) {
      if (!this.clip) {
        if (!this.queue.length) return;
        this.clip = this.queue.shift();
        this.clip.begun = true;
        this.clip.t = 0;
        if (this.clip.message) this.opts.onMessage?.(this.clip.message);
      }
      const c = this.clip;
      const step = Math.min(c.duration - c.t, remaining);
      c.t += step;
      remaining -= step;
      const p = c.duration ? c.t / c.duration : 1;
      if (!c.impacted && p >= c.impactAt) { c.impacted = true; c.impact?.(); }
      c.update?.(p);
      if (p >= 1) {
        c.finish?.();
        this.clip = null;
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    const [sx, sy] = this.fx.shakeOffset();
    ctx.translate(sx, sy);
    drawBackground(ctx, this.theme);
    const sorted = [...this.units].sort((a, b) => (a.y + a.offsetY) - (b.y + b.offsetY));
    for (const u of sorted) if (u.alpha > 0) drawUnit(ctx, u, this.time);
    if (this.projectile) {
      const { x, y, kind } = this.projectile;
      ctx.save();
      ctx.shadowColor = ELEMENT_COLORS[kind];
      ctx.shadowBlur = 16;
      ctx.fillStyle = ELEMENT_COLORS[kind];
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const u of sorted) if (u.alpha > 0.5) drawUnitBar(ctx, u);
    this.fx.draw(ctx, W, H, this.time);
    ctx.restore();
  }

  // ───────── Utilità per le clip ─────────

  hit(u, damage, { absorbed = 0, crit = false, kind = 'spark', color = '#ffffff' } = {}) {
    u.shield = Math.max(0, u.shield - absorbed);
    u.hp = Math.max(0, u.hp - damage);
    u.energy = Math.min(B.energyMax, (u.energy ?? 0) + B.energyOnHit);
    u.flash = 1;
    const r = unitRect(u);
    this.fx.burst(r.cx, r.cy, kind, crit ? 26 : 14);
    if (crit) {
      this.fx.floatText(r.cx, r.y - 10, 'CRITICO!', { color: '#ffcf4a', size: 18 });
      this.fx.shake(8, 300);
    }
    const text = damage > 0 ? `-${damage}` : absorbed ? `(${absorbed})` : '0';
    this.fx.floatText(r.cx + (Math.random() * 20 - 10), r.cy, text, { color: damage > 0 ? color : '#9fe0ff', size: crit ? 30 : 22 });
  }

  baseClip(e, extra) {
    return {
      event: e,
      message: e ? this.opts.formatEvent(e, this.result.initialUnits) : '',
      t: 0, impactAt: 0, impacted: false, begun: false,
      ...extra,
    };
  }

  introClip() {
    return {
      message: '', t: 0, impactAt: 0, impacted: false, begun: false,
      duration: DURATION.intro,
      impact: () => this.fx.banner('⚔ Inizia la battaglia!', { life: 1200 }),
      update: (p) => {
        const k = easeOut(p);
        for (const u of this.units) {
          u.alpha = k;
          u.offsetX = (u.side === 'player' ? -60 : 60) * (1 - k);
        }
      },
      finish: () => this.units.forEach((u) => { u.alpha = 1; u.offsetX = 0; }),
    };
  }

  makeClip(e) {
    const u = (id) => this.byId.get(id);

    switch (e.type) {
      case 'synergy': {
        const syn = SYNERGIES.find((s) => s.id === e.synergyId);
        const el = Object.keys(syn.requires)[0];
        return this.baseClip(e, {
          duration: DURATION.synergy,
          impact: () => {
            this.fx.banner(`✨ ${syn.name}${e.side === 'enemy' ? ' (nemici)' : ''}`, { color: ELEMENTS[el].color });
            this.units.filter((x) => x.side === e.side).forEach((x) => {
              const r = unitRect(x);
              this.fx.burst(r.cx, r.cy, el, 12);
            });
          },
        });
      }

      case 'aoe':
        return this.baseClip(e, {
          duration: DURATION.aoe, impactAt: 0.3,
          impact: () => {
            this.fx.flash(0.35);
            this.fx.shake(6, 350);
            for (const t of e.targets) {
              const target = u(t.id);
              const r = unitRect(target);
              this.fx.bolt(r.cx, r.cy);
              this.hit(target, t.damage, { absorbed: t.absorbed ?? 0, kind: 'elettro', color: '#fff27a' });
            }
          },
        });

      case 'shield':
        return this.baseClip(e, {
          duration: DURATION.shield, impactAt: 0.2,
          impact: () => {
            const x = u(e.id);
            x.shield += e.amount;
            const r = unitRect(x);
            this.fx.burst(r.cx, r.cy, 'shield', 16);
            this.fx.floatText(r.cx, r.y, `+${e.amount} scudo`, { color: '#9fe0ff', size: 16 });
          },
        });

      case 'heal':
        return this.baseClip(e, {
          duration: DURATION.heal, impactAt: 0.2,
          impact: () => {
            const x = u(e.id);
            x.hp = Math.min(x.maxHp, x.hp + e.amount);
            const r = unitRect(x);
            this.fx.burst(r.cx, r.cy, 'heal', 8);
            this.fx.floatText(r.cx, r.cy, `+${e.amount}`, { color: '#6be38a', size: 18 });
          },
        });

      case 'ability':
        return this.baseClip(e, {
          duration: DURATION.ability,
          impact: () => {
            const x = u(e.id);
            x.energy = 0;
            this.abilityStep.set(e.id, e.step);
            const r = unitRect(x);
            this.fx.burst(r.cx, r.cy, 'spark', 24);
            this.fx.floatText(r.cx, r.y - 6, `⭐ ${abilityName(e.abilityId)}`, { color: '#ffcf4a', size: 17, life: 1100 });
          },
          update: (p) => { u(e.id).offsetY = -Math.sin(p * Math.PI) * 18; },
          finish: () => { u(e.id).offsetY = 0; },
        });

      case 'attack': {
        const src = u(e.source);
        const tgt = u(e.target);
        const kind = src.element;
        const impactAt = e.ranged ? 0.55 : 0.38;
        const dx = tgt.x - src.x;
        const dy = tgt.y - src.y;
        const len = Math.hypot(dx, dy) || 1;
        return this.baseClip(e, {
          duration: e.ranged ? DURATION.ranged : DURATION.attack,
          impactAt,
          update: (p) => {
            if (e.ranged) {
              // rinculo del tiratore e proiettile in volo
              src.offsetX = -Math.sign(dx) * 6 * Math.sin(Math.min(1, p / 0.2) * Math.PI);
              if (p >= 0.15 && p < impactAt) {
                const k = (p - 0.15) / (impactAt - 0.15);
                const a = unitRect({ ...src, offsetX: 0, offsetY: 0 });
                const b = unitRect({ ...tgt, offsetX: 0, offsetY: 0 });
                this.projectile = { x: a.cx + (b.cx - a.cx) * k, y: a.cy + (b.cy - a.cy) * k - Math.sin(k * Math.PI) * 40, kind };
              } else {
                this.projectile = null;
              }
            } else if (p < 0.35) {
              const k = easeOut(p / 0.35);
              src.offsetX = dx * 0.72 * k;
              src.offsetY = dy * 0.72 * k;
            } else if (p > 0.55) {
              const k = 1 - easeOut((p - 0.55) / 0.45);
              src.offsetX = dx * 0.72 * k;
              src.offsetY = dy * 0.72 * k;
            }
            // contraccolpo del bersaglio
            const kb = p > impactAt ? Math.max(0, 1 - (p - impactAt) / 0.3) : 0;
            tgt.offsetX = (dx / len) * 12 * kb;
            tgt.offsetY = (dy / len) * 12 * kb;
          },
          impact: () => {
            this.projectile = null;
            const isAbilityAttack = this.abilityStep.get(e.source) === e.step;
            if (!isAbilityAttack) src.energy = Math.min(B.energyMax, (src.energy ?? 0) + B.energyOnAttack);
            this.hit(tgt, e.damage, { absorbed: e.absorbed, crit: e.crit, kind });
            if (!e.crit && e.damage >= tgt.maxHp * 0.25) this.fx.shake(4, 180);
          },
          finish: () => {
            src.offsetX = 0; src.offsetY = 0;
            tgt.offsetX = 0; tgt.offsetY = 0;
            this.projectile = null;
          },
        });
      }

      case 'reflect':
        return this.baseClip(e, {
          duration: DURATION.reflect, impactAt: 0.2,
          impact: () => {
            const x = u(e.target);
            x.hp = Math.max(0, x.hp - e.damage);
            x.flash = 1;
            const r = unitRect(x);
            this.fx.burst(r.cx, r.cy, 'natura', 10);
            this.fx.floatText(r.cx, r.cy, `-${e.damage}`, { color: '#9be27a', size: 18 });
          },
        });

      case 'phase2':
        return this.baseClip(e, {
          duration: DURATION.phase2, impactAt: 0.3,
          update: (p) => { u(e.id).offsetX = p < 0.3 ? Math.sin(p * 120) * 5 : 0; },
          impact: () => {
            const x = u(e.id);
            x.hp = Math.min(x.maxHp, x.hp + e.heal);
            x.element = e.element;
            this.fx.flash(0.9);
            this.fx.shake(12, 700);
            const r = unitRect(x);
            this.fx.burst(r.cx, r.cy, e.element, 50);
            this.fx.banner(`🌋 ${x.name} si infuria!`, { color: '#ff5d6c', life: 1600 });
            this.fx.floatText(r.cx, r.cy, `+${e.heal}`, { color: '#6be38a', size: 26 });
          },
          finish: () => { u(e.id).offsetX = 0; },
        });

      case 'fatigue':
        return this.baseClip(e, {
          duration: DURATION.fatigue,
          impact: () => {
            this.fx.banner('🔥 Furia dell\'Arena!', { color: '#ff5d6c' });
            this.fx.vignette = 1;
            this.fx.shake(5, 400);
          },
        });

      case 'death':
        return this.baseClip(e, {
          duration: DURATION.death,
          impact: () => {
            const r = unitRect(u(e.id));
            this.fx.burst(r.cx, r.cy, 'poof', 22);
          },
          update: (p) => {
            const x = u(e.id);
            x.alpha = 1 - p;
            x.offsetY = p * 24;
          },
          finish: () => {
            const x = u(e.id);
            x.alive = false;
            x.alpha = 0;
            x.offsetY = 0;
          },
        });

      case 'end':
        return this.baseClip(e, {
          duration: DURATION.end,
          impact: () => {
            const win = e.winner === 'player';
            this.finalBanner = [win ? '🏆 VITTORIA!' : '☠ SCONFITTA', { color: win ? '#6be38a' : '#ff5d6c', life: 100000 }];
            this.fx.banner(...this.finalBanner);
          },
          finish: () => {
            this.ended = true;
            this.opts.onEnd?.(e.winner);
          },
        });

      default:
        return this.baseClip(e, { duration: 0 });
    }
  }
}
