// Effetti visivi dell'Arena: particelle, numeri fluttuanti, scritte, scosse, lampi, fulmini.
// Solo grafica: qui Math.random() va bene, perché non influenza il risultato della battaglia.

const PRESETS = {
  fuoco:   { colors: ['#ff6b3d', '#ffd23d', '#ff9a3d'], gravity: -0.00035, speed: 0.12, life: 650, size: [3, 6] },
  acqua:   { colors: ['#3d9bff', '#8fd3ff', '#ffffff'], gravity: 0.0009, speed: 0.22, life: 600, size: [3, 5] },
  natura:  { colors: ['#4cc764', '#9be27a', '#2f8a3f'], gravity: 0.00012, speed: 0.1, life: 900, size: [3, 6] },
  elettro: { colors: ['#ffd23d', '#fff27a', '#ffffff'], gravity: 0, speed: 0.3, life: 300, size: [2, 4] },
  heal:    { colors: ['#6be38a', '#c9ffd6'], gravity: -0.0002, speed: 0.05, life: 700, size: [3, 4] },
  shield:  { colors: ['#9fe0ff', '#ffffff'], gravity: 0, speed: 0.08, life: 500, size: [2, 4] },
  poof:    { colors: ['#d8d0e8', '#a99ec9', '#ffffff'], gravity: -0.0001, speed: 0.08, life: 800, size: [4, 8] },
  spark:   { colors: ['#ffcf4a', '#ffffff'], gravity: 0.0004, speed: 0.25, life: 450, size: [2, 4] },
};

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Effects {
  constructor() {
    this.particles = [];
    this.texts = [];
    this.banners = [];
    this.bolts = [];
    this.shakeTime = 0;
    this.shakePower = 0;
    this.screenFlash = 0;
    this.vignette = 0; // Furia dell'Arena
  }

  burst(x, y, kind, count = 14) {
    const p = PRESETS[kind] ?? PRESETS.spark;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(0.3, 1) * p.speed;
      this.particles.push({
        x: x + rand(-8, 8), y: y + rand(-8, 8),
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'acqua' ? 0.12 : 0),
        g: p.gravity, life: p.life * rand(0.6, 1.2), age: 0,
        color: pick(p.colors), size: Math.round(rand(...p.size)),
      });
    }
  }

  // Scia di un proiettile
  trail(x, y, kind) {
    const p = PRESETS[kind] ?? PRESETS.spark;
    this.particles.push({ x, y, vx: rand(-0.02, 0.02), vy: rand(-0.02, 0.02), g: 0, life: 250, age: 0, color: pick(p.colors), size: Math.round(rand(...p.size)) });
  }

  floatText(x, y, text, { color = '#ffffff', size = 22, life = 900 } = {}) {
    this.texts.push({ x, y, text, color, size, life, age: 0 });
  }

  banner(text, { color = '#ffcf4a', life = 1100 } = {}) {
    this.banners.push({ text, color, life, age: 0 });
  }

  bolt(x, y) {
    const pts = [];
    let cx = x + rand(-20, 20);
    for (let yy = y - 140; yy < y; yy += 18) {
      pts.push([cx, yy]);
      cx += rand(-14, 14);
    }
    pts.push([x, y]);
    this.bolts.push({ pts, life: 220, age: 0 });
  }

  shake(power = 6, time = 250) {
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeTime = Math.max(this.shakeTime, time);
  }

  flash(amount = 0.6) {
    this.screenFlash = Math.max(this.screenFlash, amount);
  }

  clear() {
    this.particles = [];
    this.texts = [];
    this.banners = [];
    this.bolts = [];
    this.shakeTime = 0;
    this.screenFlash = 0;
  }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const t of this.texts) t.age += dt;
    this.texts = this.texts.filter((t) => t.age < t.life);
    for (const b of this.banners) b.age += dt;
    this.banners = this.banners.filter((b) => b.age < b.life);
    for (const b of this.bolts) b.age += dt;
    this.bolts = this.bolts.filter((b) => b.age < b.life);
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    this.screenFlash = Math.max(0, this.screenFlash - dt / 400);
  }

  // Spostamento della telecamera per la scossa
  shakeOffset() {
    if (this.shakeTime <= 0) return [0, 0];
    const k = this.shakePower * Math.min(1, this.shakeTime / 250);
    return [rand(-k, k), rand(-k, k)];
  }

  draw(ctx, W, H, time) {
    for (const b of this.bolts) {
      ctx.save();
      ctx.globalAlpha = 1 - b.age / b.life;
      ctx.strokeStyle = '#fff27a';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ffd23d';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const t of this.texts) {
      const k = t.age / t.life;
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 - Math.min(0.2, (k - 0.15));
      ctx.save();
      ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      ctx.font = `bold ${Math.round(t.size * pop)}px ui-monospace, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#141022';
      const y = t.y - k * 40;
      ctx.strokeText(t.text, t.x, y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, y);
      ctx.restore();
    }

    if (this.vignette > 0) {
      ctx.save();
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
      g.addColorStop(0, '#ff000000');
      g.addColorStop(1, `rgba(255,40,40,${this.vignette * (0.22 + Math.sin(time / 300) * 0.06)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    this.banners.forEach((b, i) => {
      const k = b.age / b.life;
      const slide = k < 0.15 ? 1 - k / 0.15 : k > 0.85 ? (k - 0.85) / 0.15 : 0;
      const y = 70 + i * 52;
      ctx.save();
      ctx.globalAlpha = 1 - slide;
      ctx.translate(-slide * 120, 0);
      ctx.fillStyle = '#141022e0';
      ctx.fillRect(W / 2 - 230, y - 26, 460, 42);
      ctx.fillStyle = b.color;
      ctx.fillRect(W / 2 - 230, y - 26, 6, 42);
      ctx.font = 'bold 20px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.text, W / 2, y + 2);
      ctx.restore();
    });

    if (this.screenFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.screenFlash})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}
