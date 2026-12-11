// Modelli 3D di tutte le creature.
// Tre anatomie con parametri, una per linea evolutiva:
//   granchio (Tank) · rapace (Tiratore) · canide (Assassino)
// più i due boss e le uova. Ogni funzione restituisce { root, update(t) }:
// root è il gruppo da mettere in scena (guarda verso +X, piedi a y = 0),
// update anima respiro, coda, ali e fiamme (t = secondi).

import { THREE, toon, unlit, ball, capsule, chain, cone, frustum, eye, flame, flicker, bolt, onSurface, blade, ring, EGG_GEO } from './kit3d.js';

const mirror = (fn) => [1, -1].forEach((side) => fn(side));
const STAGE_SCALE = [0.74, 0.88, 1];
const darker = (hex, k = 0.72) => new THREE.Color(hex).multiplyScalar(k).getHex();

// ───────── Decorazioni per elemento ─────────

const LAVA = () => toon(0xffa020, { glow: 0.9 });
const VOLT = () => toon(0xffd23d, { glow: 0.55 });
const LEAF = () => toon(0x4cbf5a);
const THORN = () => toon(0x7a5230);

function coralBranch(parent, base, h, s = 1) {
  const m = toon(0xff7a8a);
  const [x, y, z] = base;
  chain(parent, m, [[x, y, z], [x + 0.03 * s, y + h * 0.5, z], [x - 0.02 * s, y + h, z + 0.04]], 0.07, 0.04);
  chain(parent, m, [[x + 0.02, y + h * 0.45, z], [x + 0.14 * s, y + h * 0.7, z + 0.05], [x + 0.16 * s, y + h * 0.9, z + 0.05]], 0.045, 0.03);
  chain(parent, m, [[x, y + h * 0.65, z], [x - 0.12 * s, y + h * 0.8, z - 0.04], [x - 0.13 * s, y + h, z - 0.05]], 0.04, 0.028);
}

function coil(parent, base, h) {
  const [x, y, z] = base;
  frustum(parent, toon(0x6b6f86), [x, y + h / 2, z], 0.07, 0.06, h);
  for (let i = 1; i <= 3; i++) ring(parent, toon(0xd9824a), [x, y + (h * i) / 4, z], 0.1, 0.025);
  ball(parent, toon(0xfff06a, { glow: 1 }), [x, y + h + 0.08, z], 0.09);
}

function leafy(parent, base, dir, len, width = len * 0.32) {
  const [x, y, z] = base;
  const n = new THREE.Vector3(...dir).normalize().multiplyScalar(len);
  return blade(parent, LEAF(), base, [x + n.x, y + n.y, z + n.z], width, width * 0.22);
}

// ═════════ Anatomia 1: GRANCHIO (Tank) ═════════

function crab(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(STAGE_SCALE[o.stage]);
  const shell = toon(o.shell);
  const under = toon(o.under);
  const clawM = toon(o.claw ?? o.shell);
  const far = toon(darker(o.claw ?? o.shell));
  const white = toon(0xf4ecd8);
  const C = [-0.05, 0.82, 0];
  const R = [0.72, 0.4, 0.68];

  ball(body, under, [0.1, 0.62, 0], [0.62, 0.34, 0.6]);
  ball(body, shell, C, R);
  // spuntoni lungo il bordo del carapace
  const n = o.spikes ?? 7;
  for (let i = 0; i < n; i++) {
    const a = -1.25 + (i / (n - 1)) * 2.5;
    const p = onSurface(C, R, [-Math.cos(a) * 0.4 - 0.2, 0.5, Math.sin(a)], -0.04);
    const tip = p.clone().add(new THREE.Vector3(-0.35, 0.55, Math.sin(a) * 1.2).normalize().multiplyScalar(0.22 + o.stage * 0.06));
    cone(body, shell, p, tip, 0.07);
  }
  o.shellFx?.(body, C, R);

  // zampe appuntite, tre per lato
  mirror((s) => {
    [-0.35, -0.05, 0.25].forEach((x, i) => {
      const m = s > 0 ? clawM : far;
      capsule(body, m, [x, 0.55, 0.5 * s], [x - 0.08, 0.72, 0.95 * s], 0.08, 0.06);
      capsule(body, m, [x - 0.08, 0.72, 0.95 * s], [x - 0.12 - i * 0.04, 0.25, 1.15 * s], 0.06, 0.04);
      cone(body, m, [x - 0.12 - i * 0.04, 0.26, 1.15 * s], [x - 0.14 - i * 0.04, 0.0, 1.18 * s], 0.04);
    });
  });

  // chele: quella sul lato +z è più grande
  const claws = [];
  mirror((s) => {
    const k = (s > 0 ? 1.2 : 0.88) * (o.bigClaw ?? 1);
    const m = s > 0 ? clawM : far;
    const g = new THREE.Group();
    g.position.set(0.4, 0.55, 0.5 * s);
    capsule(g, m, [0, 0, 0], [0.22, 0.12, 0.38 * s], 0.11, 0.1);
    capsule(g, m, [0.22, 0.12, 0.38 * s], [0.5, 0.2, 0.5 * s], 0.1, 0.12);
    const pincer = new THREE.Group();
    pincer.position.set(0.56, 0.22, 0.52 * s);
    pincer.rotation.y = -0.35 * s;
    pincer.scale.setScalar(k);
    ball(pincer, m, [0.18, 0.08, 0], [0.32, 0.17, 0.17], [0, 0, 0.25]);
    cone(pincer, m, [0.38, 0.14, 0], [0.62, 0.02, 0], 0.09);
    ball(pincer, m, [0.2, -0.12, 0], [0.24, 0.09, 0.12], [0, 0, -0.15]);
    cone(pincer, m, [0.36, -0.14, 0], [0.54, -0.04, 0], 0.06);
    o.clawFx?.(pincer, s);
    g.add(pincer);
    body.add(g);
    claws.push(pincer);
  });

  // volto: bocca dentata e occhi sotto l'orlo del carapace
  ball(body, toon(0x2a0c08), [0.7, 0.6, 0], [0.08, 0.07, 0.2]);
  [-0.12, -0.04, 0.04, 0.12].forEach((z) => cone(body, white, [0.75, 0.66, z], [0.77, 0.57, z], 0.025));
  mirror((s) => eye(body, [0.62, 0.84, 0.2 * s], [0.85, 0.3, 0.45 * s], 0.1, o.iris, { skin: o.shell, tilt: s, glow: 0.8 }));

  return {
    root,
    update(t) {
      body.position.y = Math.sin(t * 1.6) * 0.012;
      claws.forEach((c, i) => { c.rotation.z = Math.sin(t * 2 + i * 1.3) * 0.12; });
      flicker(root, t);
    },
  };
}

const lavaCracks = (lines) => (body, C, R) => lines.forEach((dirs) => {
  for (let i = 0; i < dirs.length - 1; i++) capsule(body, LAVA(), onSurface(C, R, dirs[i], -0.01), onSurface(C, R, dirs[i + 1], -0.01), 0.035);
});
const shellLine = (mat) => (body, C, R) => {
  const dirs = [[0.7, 0.4, 0.6], [0.3, 0.6, 0.75], [-0.1, 0.45, 0.9], [-0.5, 0.55, 0.7], [-0.85, 0.35, 0.5]];
  for (let i = 0; i < dirs.length - 1; i++) capsule(body, mat, onSurface(C, R, dirs[i], -0.01), onSurface(C, R, dirs[i + 1], -0.01), 0.045);
};

export const chelotto = () => crab({ stage: 0, shell: 0x2f8fd0, under: 0x9ad8f2, iris: 0xff4a2a, spikes: 5 });

export const magmachela = () => crab({
  stage: 1, shell: 0x5e4b47, under: 0xff8a4a, claw: 0xff6a32, iris: 0xffc21a,
  shellFx: (b, C, R) => {
    lavaCracks([[[0.5, 0.6, 0.6], [0.1, 0.5, 0.9]], [[-0.4, 0.7, -0.5], [-0.8, 0.4, -0.6]], [[0.6, 0.5, -0.5], [0.8, 0.2, -0.7]]])(b, C, R);
    flame(b, onSurface(C, R, [-0.1, 1, 0.3], -0.05), 0.16, { lean: 0.2 });
    flame(b, onSurface(C, R, [-0.4, 1, -0.3], -0.05), 0.13, { lean: -0.2 });
  },
});

export const vulcarapace = () => crab({
  stage: 2, shell: 0x4a3a37, under: 0xff7038, claw: 0xe8501f, iris: 0xffe14a, spikes: 9, bigClaw: 1.1,
  shellFx: (b, C, R) => {
    lavaCracks([[[0.5, 0.6, 0.6], [0.1, 0.5, 0.9], [-0.2, 0.4, 1]], [[-0.4, 0.7, -0.5], [-0.8, 0.4, -0.6]], [[0.6, 0.5, -0.5], [0.8, 0.2, -0.7]], [[-0.5, 0.6, 0.4], [-0.9, 0.3, 0.5]]])(b, C, R);
    frustum(b, toon(0x4a3a37), [-0.12, 1.42, 0], 0.42, 0.16, 0.62);
    ball(b, LAVA(), [-0.12, 1.73, 0], [0.15, 0.04, 0.15]);
    capsule(b, LAVA(), [-0.08, 1.72, 0.1], [0.05, 1.3, 0.3], 0.035);
    flame(b, [-0.12, 1.72, 0], 0.3);
  },
});

export const corallarmo = () => crab({
  stage: 1, shell: 0x2f63c8, under: 0x86d2ff, iris: 0xffcc33, bigClaw: 1.05,
  shellFx: (b, C, R) => {
    coralBranch(b, onSurface(C, R, [-0.1, 1, 0.35], -0.05).toArray(), 0.45, 1);
    coralBranch(b, onSurface(C, R, [-0.5, 1, -0.3], -0.05).toArray(), 0.35, -1);
    [[0.3, 0.8, 0.5], [-0.6, 0.7, 0.5], [0.2, 0.9, -0.5]].forEach((d) => ball(b, toon(0xe8f4ff), onSurface(C, R, d, -0.02), 0.06));
  },
});

export const bastiocorallo = () => crab({
  stage: 2, shell: 0x1f47a8, under: 0x6fbcff, iris: 0xffe14a, spikes: 9, bigClaw: 1.15,
  shellFx: (b, C, R) => {
    coralBranch(b, onSurface(C, R, [0.2, 1, 0.55], -0.05).toArray(), 0.55, 1);
    coralBranch(b, onSurface(C, R, [-0.5, 1, -0.5], -0.05).toArray(), 0.5, -1);
    // torre di conchiglia con anelli e corona d'oro
    frustum(b, toon(0xe9dcc4), [-0.15, 1.4, 0], 0.34, 0.14, 0.7);
    [1.2, 1.38, 1.56].forEach((y, i) => ring(b, toon(0xc9b48e), [-0.15, y, 0], 0.3 - i * 0.06, 0.04));
    const gold = toon(0xffd447, { glow: 0.15 });
    ring(b, gold, [-0.15, 1.78, 0], 0.14, 0.035);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      cone(b, gold, [-0.15 + Math.cos(a) * 0.14, 1.78, Math.sin(a) * 0.14], [-0.15 + Math.cos(a) * 0.16, 1.95, Math.sin(a) * 0.16], 0.04);
    }
  },
});

export const voltachela = () => crab({
  stage: 1, shell: 0xf0b81e, under: 0xffe58a, iris: 0x2a6cff,
  shellFx: (b, C, R) => {
    coil(b, onSurface(C, R, [-0.2, 1, 0.25], -0.05).toArray(), 0.32);
    coil(b, onSurface(C, R, [-0.5, 1, -0.25], -0.05).toArray(), 0.24);
    shellLine(toon(0x2a3a7a))(b, C, R);
  },
  clawFx: (p) => bolt(p, [0.55, 0.3, 0], 0.13, 0xfff06a, 0.6),
});

export const tesladonte = () => crab({
  stage: 2, shell: 0x3b4066, under: 0xffd23d, claw: 0x4a5080, iris: 0xffe14a, spikes: 9, bigClaw: 1.12,
  shellFx: (b, C, R) => {
    coil(b, onSurface(C, R, [0.1, 1, 0.35], -0.05).toArray(), 0.45);
    coil(b, onSurface(C, R, [-0.25, 1, 0], -0.05).toArray(), 0.6);
    coil(b, onSurface(C, R, [-0.55, 1, -0.35], -0.05).toArray(), 0.4);
    shellLine(VOLT())(b, C, R);
  },
  clawFx: (p) => bolt(p, [0.6, 0.32, 0], 0.16, 0xfff06a, 0.6),
});

// ═════════ Anatomia 2: RAPACE (Tiratore) ═════════

function bird(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(STAGE_SCALE[o.stage]);
  const plume = toon(o.body);
  const wingM = toon(o.wing ?? o.body);
  const tipM = toon(o.tip ?? o.wing ?? o.body, { glow: o.tipGlow ?? 0 });
  const chest = toon(o.chest);
  const beakM = toon(o.beak);
  const legM = toon(o.leg ?? 0xc9922a);
  const lift = ((o.legs ?? 1) - 1) * 0.5;

  ball(body, plume, [0, 1.0 + lift, 0], [0.38, 0.48, 0.34], [0, 0, -0.25]);
  ball(body, chest, [0.14, 0.92 + lift, 0], [0.28, 0.38, 0.28], [0, 0, -0.2]);
  // zampe con artigli
  mirror((s) => {
    capsule(body, legM, [0.0, 0.6 + lift, 0.12 * s], [0.05, 0.1, 0.13 * s], 0.05, 0.04);
    [[0.18, 0.04], [0.12, 0.13], [-0.1, 0]].forEach(([dx, dz]) => cone(body, legM, [0.05, 0.08, 0.13 * s], [0.05 + dx, 0.0, 0.13 * s + dz * s], 0.025));
  });
  // coda
  const tail = new THREE.Group();
  tail.position.set(-0.3, 0.75 + lift, 0);
  if (o.tail) o.tail(tail);
  else [-0.2, 0, 0.2].forEach((z) => blade(tail, wingM, [0, 0, z * 0.5], [-0.75, -0.3, z * 1.4], 0.1, 0.03));
  body.add(tail);

  // collo e testa
  const neck = o.neck ?? 0;
  const head = new THREE.Group();
  head.position.set(0.24 + neck * 0.18, 1.55 + lift + neck * 0.55, 0);
  head.scale.setScalar(o.head ?? 1);
  body.add(head);
  if (neck) chain(body, plume, [[0.12, 1.25 + lift, 0], [0.32, 1.45 + lift + neck * 0.2, 0], [0.24 + neck * 0.18, 1.55 + lift + neck * 0.5, 0]], 0.17, 0.13);
  else capsule(body, plume, [0.12, 1.25 + lift, 0], [0.22, 1.5 + lift, 0], 0.2, 0.17);
  ball(head, plume, [0, 0, 0], [0.26, 0.24, 0.24]);
  o.face?.(head);
  // becco a uncino
  const bl = o.beakLen ?? 1;
  cone(head, beakM, [0.18, -0.02, 0], [0.18 + 0.3 * bl, -0.1, 0], 0.08);
  cone(head, beakM, [0.12 + 0.3 * bl, -0.08, 0], [0.17 + 0.3 * bl, -0.2, 0], 0.035);
  cone(head, toon(darker(o.beak, 0.75)), [0.16, -0.08, 0], [0.16 + 0.2 * bl, -0.14, 0], 0.05);
  mirror((s) => eye(head, [0.13, 0.03, 0.17 * s], [0.55, 0.05, 0.85 * s], 0.08, o.iris, { skin: o.body, tilt: s, slit: false, glow: o.eyeGlow ?? 0.5 }));
  o.crest?.(head);

  // ali: spiegate a ventaglio oppure chiuse lungo il corpo
  const wings = [];
  mirror((s) => {
    const w = new THREE.Group();
    w.position.set(-0.02, 1.22 + lift, 0.28 * s);
    for (let i = 0; i < 6; i++) {
      let dir;
      let len;
      if (o.spread) {
        const a = 0.35 + i * 0.2;
        len = 0.55 + i * 0.09;
        dir = new THREE.Vector3(-Math.cos(a) * 0.55, Math.sin(a), 0.5 * s).normalize();
      } else {
        const a = 0.15 + i * 0.12;
        len = 0.42 + i * 0.06;
        dir = new THREE.Vector3(-Math.cos(a), -Math.sin(a) * 0.9, 0.12 * s).normalize();
      }
      blade(w, i > 3 ? tipM : wingM, [0, 0, 0], dir.clone().multiplyScalar(len), 0.075, 0.03);
      o.featherFx?.(w, dir.clone().multiplyScalar(len), i);
    }
    ball(w, wingM, [0, o.spread ? 0.12 : -0.05, 0.06 * s], [0.2, 0.24, 0.08], [0, 0, 0.5]);
    body.add(w);
    wings.push(w);
  });

  return {
    root,
    update(t) {
      body.position.y = Math.sin(t * 2.4) * 0.02;
      const flap = o.spread ? 0.1 + Math.sin(t * 2.4) * 0.12 : Math.sin(t * 1.2) * 0.03;
      wings.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * flap; });
      head.rotation.z = Math.sin(t * 1.3) * 0.05;
      tail.rotation.z = Math.sin(t * 2) * 0.05;
      flicker(root, t);
    },
  };
}

const thornCrest = (n, len) => (h) => {
  for (let i = 0; i < n; i++) {
    const a = 0.5 + (i / Math.max(1, n - 1)) * 1.3;
    cone(h, THORN(), [-0.05, 0.12, 0], [-Math.cos(a) * len, 0.12 + Math.sin(a) * len, 0], 0.05);
  }
};
const flameCrest = (h) => { flame(h, [-0.05, 0.2, 0], 0.16, { lean: 0.6 }); flame(h, [-0.15, 0.14, 0], 0.13, { lean: 0.9 }); };
const finCrest = (size) => (h) => blade(h, toon(0x6fd0ff), [-0.05, 0.15, 0], [-0.45 * size, 0.5 * size, 0], 0.12 * size, 0.04);

export const picchiolo = () => bird({
  stage: 0, body: 0x68b84a, wing: 0x4f9a3a, chest: 0xf3e7b6, beak: 0xf2b134, iris: 0xff4a2a,
  crest: (h) => { leafy(h, [-0.02, 0.2, 0], [-0.4, 1, 0], 0.3); leafy(h, [-0.06, 0.18, 0], [-1, 0.7, 0], 0.32); },
});

export const rovaquila = () => bird({
  stage: 1, body: 0x3a9447, wing: 0x2b7a3a, chest: 0xe9e0b0, beak: 0xe8c34a, iris: 0xffb000,
  crest: thornCrest(4, 0.32),
  featherFx: (w, tip, i) => { if (i % 2) cone(w, THORN(), tip.clone().multiplyScalar(0.7), tip.clone().multiplyScalar(0.7).add(new THREE.Vector3(0, -0.12, 0)), 0.03); },
});

export const spinagrifo = () => bird({
  stage: 2, spread: true, body: 0x2f7f3c, wing: 0x256c33, tip: 0x3a9447, chest: 0xdfe3a6, beak: 0xe8c34a, iris: 0xffe14a, eyeGlow: 0.9,
  crest: thornCrest(6, 0.42),
  featherFx: (w, tip) => cone(w, THORN(), tip, tip.clone().multiplyScalar(1.18), 0.035),
  tail: (t) => [-0.25, 0, 0.25].forEach((z) => leafy(t, [0, 0, z * 0.5], [-1, -0.3, z * 1.5], 0.7, 0.16)),
});

export const braciuffo = () => bird({
  stage: 1, head: 1.25, body: 0xdf5128, wing: 0xb8391a, chest: 0xffd08a, beak: 0xffd23d, beakLen: 0.55, iris: 0xffe14a, eyeGlow: 0.8,
  face: (h) => mirror((s) => ball(h, toon(0xffb46a), [0.12, 0.0, 0.1 * s], [0.12, 0.15, 0.13])),
  crest: (h) => mirror((s) => flame(h, [-0.02, 0.18, 0.14 * s], 0.13, { lean: 0.3 })),
});

export const cenerfenice = () => bird({
  stage: 2, spread: true, body: 0xff5a1f, wing: 0xff7a2a, tip: 0xffc23d, tipGlow: 0.35, chest: 0xffd88a, beak: 0xf2c040, iris: 0xfff2a0, eyeGlow: 0.9,
  crest: flameCrest,
  featherFx: (w, tip, i) => { if (i >= 4) flame(w, tip.clone().multiplyScalar(1.05), 0.09, { lean: 0.4 }); },
  tail: (t) => {
    [-0.2, 0, 0.2].forEach((z) => blade(t, toon(0xff7a2a), [0, 0, z * 0.5], [-0.75, -0.3, z * 1.4], 0.1, 0.03));
    flame(t, [-0.7, -0.2, 0], 0.2, { lean: 1.3 });
  },
});

export const idrairone = () => bird({
  stage: 1, neck: 1, legs: 1.35, body: 0x4f9fe0, wing: 0x3a82c8, chest: 0xe6f4ff, beak: 0xffcf4a, beakLen: 1.7, iris: 0xff5a3d,
  crest: finCrest(1),
});

export const tempestairone = () => bird({
  stage: 2, spread: true, neck: 1, legs: 1.35, body: 0x2f68cf, wing: 0x2a5ab4, tip: 0x6fd0ff, tipGlow: 0.25, chest: 0xcfe8ff, beak: 0xffd447, beakLen: 1.8, iris: 0xffe14a, eyeGlow: 0.9,
  crest: finCrest(1.4),
  featherFx: (w, tip, i) => { if (i >= 3) ball(w, unlit(0x9fe6ff, { opacity: 0.75 }), tip.clone().multiplyScalar(1.12), 0.05); },
});

// ═════════ Anatomia 3: CANIDE (Assassino) ═════════

function canine(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(STAGE_SCALE[o.stage]);
  const fur = toon(o.fur);
  const furDark = toon(darker(o.fur));
  const belly = toon(o.belly);
  const white = toon(0xf4f0e6);

  // busto muscoloso: petto alto, fianchi stretti
  const torso = ball(body, fur, [0.05, 0.98, 0], [0.62, 0.36, 0.34]);
  ball(body, fur, [0.48, 1.08, 0], [0.4, 0.44, 0.36]);
  ball(body, fur, [-0.45, 1.0, 0], [0.36, 0.38, 0.32]);
  ball(body, belly, [0.2, 0.82, 0], [0.5, 0.2, 0.26]);
  o.bodyFx?.(body);
  o.mane?.(body);

  // zampe: anteriori dritte, posteriori a "Z" come un lupo vero; quelle lontane più scure
  mirror((s) => {
    const m = s > 0 ? fur : furDark;
    const z = 0.2 * s;
    capsule(body, m, [0.55, 0.95, z], [0.6, 0.48, z], 0.13, 0.09);
    capsule(body, m, [0.6, 0.48, z], [0.62, 0.1, z], 0.085, 0.075);
    ball(body, m, [0.68, 0.06, z], [0.13, 0.07, 0.1]);
    [-0.05, 0, 0.05].forEach((dz) => cone(body, white, [0.76, 0.05, z + dz], [0.84, 0.0, z + dz], 0.022));
    ball(body, m, [-0.5, 0.88, z], [0.24, 0.32, 0.15]);
    capsule(body, m, [-0.55, 0.72, z], [-0.72, 0.38, z], 0.12, 0.075);
    capsule(body, m, [-0.72, 0.38, z], [-0.62, 0.1, z], 0.07, 0.07);
    ball(body, m, [-0.56, 0.06, z], [0.13, 0.07, 0.1]);
  });

  // coda
  const tail = new THREE.Group();
  tail.position.set(-0.78, 1.08, 0);
  chain(tail, fur, [[0, 0, 0], [-0.28, 0.2, 0], [-0.38, 0.55, 0], [-0.25, 0.9, 0]], 0.13, 0.08);
  o.tailFx?.(tail);
  body.add(tail);

  // collo e testa
  capsule(body, fur, [0.5, 1.18, 0], [0.84, 1.46, 0], 0.24, 0.19);
  const head = new THREE.Group();
  head.position.set(0.88, 1.5, 0);
  body.add(head);
  ball(head, fur, [0, 0, 0], [0.3, 0.26, 0.26]);
  ball(head, fur, [0.12, -0.1, 0.0], [0.22, 0.17, 0.2]);
  capsule(head, fur, [0.15, -0.06, 0], [0.48, -0.12, 0], 0.14, 0.085);
  capsule(head, belly, [0.14, -0.19, 0], [0.4, -0.25, 0], 0.09, 0.05);
  ball(head, toon(0x141022), [0.52, -0.1, 0], [0.06, 0.05, 0.06]);
  [0.24, 0.31, 0.38].forEach((x, i) => mirror((s) => cone(head, white, [x, -0.15, 0.065 * s], [x + 0.01, -0.22 - (i === 0 ? 0.03 : 0), 0.06 * s], 0.022)));
  mirror((s) => {
    cone(head, fur, [-0.08, 0.16, 0.13 * s], [-0.2, 0.62, 0.22 * s], 0.11);
    cone(head, toon(o.ear ?? 0xff9fb0), [-0.07, 0.24, 0.15 * s], [-0.17, 0.52, 0.22 * s], 0.05);
    o.earFx?.(head, s);
    eye(head, [0.2, 0.06, 0.15 * s], [0.55, 0.15, 0.8 * s], 0.075, o.iris, { skin: o.fur, tilt: s, glow: o.eyeGlow ?? 0.6 });
  });
  o.headFx?.(head);

  return {
    root,
    update(t) {
      body.position.y = Math.sin(t * 2.2) * 0.015;
      torso.scale.y = 0.36 * (1 + Math.sin(t * 2.2) * 0.03);
      head.rotation.z = Math.sin(t * 1.1) * 0.04;
      tail.rotation.z = Math.sin(t * 3) * 0.12;
      tail.rotation.y = Math.sin(t * 1.7) * 0.2;
      flicker(root, t);
    },
  };
}

const zigzag = (mat) => (body) => mirror((s) => {
  const z = 0.335 * s;
  const pts = [[-0.55, 1.1], [-0.35, 0.92], [-0.15, 1.12], [0.05, 0.92], [0.25, 1.12], [0.45, 0.96]];
  for (let i = 0; i < pts.length - 1; i++) capsule(body, mat, [pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], 0.045);
});
const spikeMane = (mat) => (body) => [[0.55, 1.5, 0, -0.7, 1.95, 0], [0.4, 1.45, 0.14, -0.15, 1.75, 0.3], [0.4, 1.45, -0.14, -0.15, 1.75, -0.3], [0.62, 1.38, 0.22, 0.2, 1.5, 0.48], [0.62, 1.38, -0.22, 0.2, 1.5, -0.48]]
  .forEach(([x, y, z, tx, ty, tz]) => cone(body, mat, [x, y, z], [tx, ty, tz], 0.11));

export const zannetta = () => canine({
  stage: 0, fur: 0xf5c542, belly: 0xfff3c4, ear: 0x2a3a7a, iris: 0x2a6cff,
  bodyFx: zigzag(toon(0x2a3a7a)),
  tailFx: (t) => bolt(t, [-0.22, 1.1, 0], 0.18, 0x2a3a7a, -0.3),
});

export const fulmivolpe = () => canine({
  stage: 1, fur: 0xffd23d, belly: 0xfff6cc, ear: 0x1d3f99, iris: 0x1d5fd6,
  bodyFx: zigzag(toon(0x1d3f99)),
  mane: spikeMane(toon(0xffe680)),
  tailFx: (t) => bolt(t, [-0.22, 1.14, 0], 0.24, 0x3a7bff, -0.3),
});

export const tuonolupo = () => canine({
  stage: 2, fur: 0x2c3570, belly: 0x6a78c8, ear: 0xffd23d, iris: 0xffe14a, eyeGlow: 0.9,
  bodyFx: zigzag(VOLT()),
  mane: spikeMane(VOLT()),
  tailFx: (t) => bolt(t, [-0.22, 1.12, 0], 0.22, 0xffd23d, -0.3),
});

export const braciazanna = () => canine({
  stage: 1, fur: 0xe8542a, belly: 0xffd08a, ear: 0xffb000, iris: 0xffe14a,
  tailFx: (t) => flame(t, [-0.25, 0.9, 0], 0.22, { lean: 0.2 }),
  earFx: (h, s) => flame(h, [-0.2, 0.6, 0.22 * s], 0.08),
});

export const vulcanzanna = () => canine({
  stage: 2, fur: 0x3d2e2c, belly: 0x5e4844, ear: 0xff7a2a, iris: 0xffb000, eyeGlow: 1,
  bodyFx: zigzag(LAVA()),
  mane: (b) => [[0.5, 1.45, 0, 0.2], [0.3, 1.4, 0.15, -0.3], [0.3, 1.4, -0.15, -0.3], [0.1, 1.32, 0, -0.5]].forEach(([x, y, z, l]) => flame(b, [x, y, z], 0.2, { lean: l })),
  tailFx: (t) => { capsule(t, LAVA(), [-0.05, 0.1, 0.1], [-0.33, 0.5, 0.06], 0.03); flame(t, [-0.25, 0.9, 0], 0.28, { lean: 0.2 }); },
  earFx: (h, s) => flame(h, [-0.2, 0.6, 0.22 * s], 0.1),
});

export const muschivolpe = () => canine({
  stage: 1, fur: 0x5aa846, belly: 0xd9f0b0, ear: 0x2c6a22, iris: 0xffcc33,
  bodyFx: (b) => [[0.0, 1.3, 0.12, 0.13], [-0.35, 1.3, -0.1, 0.11], [0.3, 1.38, -0.12, 0.1]].forEach(([x, y, z, r]) => ball(b, toon(0x3c8a32), [x, y, z], [r * 1.4, r * 0.5, r * 1.2])),
  tailFx: (t) => { leafy(t, [-0.25, 0.88, 0], [-0.3, 1, 0.2], 0.32); leafy(t, [-0.25, 0.88, 0], [0.3, 1, -0.2], 0.3); },
});

export const sylvolupo = () => canine({
  stage: 2, fur: 0x6b4f35, belly: 0xa5855e, ear: 0x3d7a2a, iris: 0x9cff5a, eyeGlow: 1,
  bodyFx: (b) => [[0.05, 1.3, 0.14, 0.2], [-0.4, 1.3, -0.1, 0.17]].forEach(([x, y, z, r]) => ball(b, THORN(), [x, y, z], [r * 1.3, r * 0.45, r])),
  mane: (b) => [[0.55, 1.42, 0.2], [0.55, 1.42, -0.2], [0.4, 1.4, 0], [0.62, 1.3, 0.3], [0.62, 1.3, -0.3]].forEach(([x, y, z]) => leafy(b, [x, y, z], [-0.6, 0.5, z * 2], 0.36, 0.13)),
  // corna di rami
  headFx: (h) => mirror((s) => {
    chain(h, THORN(), [[-0.05, 0.2, 0.1 * s], [-0.15, 0.5, 0.2 * s], [-0.3, 0.75, 0.25 * s]], 0.05, 0.03);
    capsule(h, THORN(), [-0.15, 0.5, 0.2 * s], [0.0, 0.68, 0.28 * s], 0.035, 0.025);
    leafy(h, [-0.3, 0.75, 0.25 * s], [-0.5, 0.6, 0.3 * s], 0.2);
  }),
  tailFx: (t) => [[-0.3, 1, 0.2], [0.2, 1, -0.2], [-0.8, 0.6, 0]].forEach((d) => leafy(t, [-0.25, 0.88, 0], d, 0.34)),
});

// ═════════ Boss ═════════

export function colosso_fango() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mud = toon(0x7a5838);
  const mudDark = toon(0x5e4329);
  const rock = toon(0x6e625c);
  const glowG = toon(0x9cff5a, { glow: 1 });
  const C = [0, 1.05, 0];
  const R = [0.75, 0.85, 0.65];

  ball(body, mud, C, R);
  ball(body, mudDark, [0.2, 0.55, 0], [0.6, 0.35, 0.55]);
  // gambe tozze
  mirror((s) => capsule(body, s > 0 ? mud : mudDark, [0, 0.5, 0.32 * s], [0.05, 0.15, 0.38 * s], 0.24, 0.26));
  // rocce incastrate e crepe luminose
  [[0.6, 0.3, 0.6, 0.16], [0.4, -0.2, 0.8, 0.14], [-0.3, 0.5, 0.8, 0.12], [0.7, 0.6, -0.4, 0.13]].forEach(([x, y, z, r]) => ball(body, rock, onSurface(C, R, [x, y, z], -0.03), [r, r * 0.8, r]));
  [[[0.8, -0.1, 0.5], [0.7, -0.4, 0.6]], [[0.3, 0.1, 0.9], [0.1, -0.3, 0.95]]].forEach(([a, b]) => capsule(body, glowG, onSurface(C, R, a, -0.01), onSurface(C, R, b, -0.01), 0.035));
  // cappello di muschio e corna di radice
  ball(body, toon(0x5aa846), [-0.05, 1.72, 0], [0.55, 0.2, 0.5]);
  mirror((s) => {
    chain(body, THORN(), [[-0.1, 1.8, 0.25 * s], [-0.25, 2.15, 0.4 * s], [-0.15, 2.45, 0.45 * s]], 0.09, 0.04);
    leafy(body, [-0.15, 2.45, 0.45 * s], [-0.4, 0.8, 0.3 * s], 0.25);
  });
  // braccia enormi con pugni di roccia
  const arms = [];
  mirror((s) => {
    const g = new THREE.Group();
    g.position.set(0.15, 1.35, 0.62 * s);
    const m = s > 0 ? mud : mudDark;
    capsule(g, m, [0, 0, 0], [0.25, -0.45, 0.25 * s], 0.24, 0.2);
    capsule(g, m, [0.25, -0.45, 0.25 * s], [0.45, -0.95, 0.2 * s], 0.2, 0.22);
    ball(g, rock, [0.5, -1.05, 0.2 * s], [0.3, 0.26, 0.28]);
    body.add(g);
    arms.push(g);
  });
  // volto in ombra con occhi luminosi e bocca dentata
  ball(body, toon(0x3a2614), onSurface(C, R, [1, 0.35, 0], -0.08), [0.12, 0.2, 0.45]);
  mirror((s) => eye(body, onSurface(C, R, [1, 0.42, 0.25 * s], -0.02), [1, 0.2, 0.35 * s], 0.11, 0x9cff5a, { skin: 0x5e4329, tilt: s, slit: false, glow: 1.2 }));
  const mouthP = onSurface(C, R, [1, 0.05, 0], -0.04);
  ball(body, toon(0x1a0c06), mouthP, [0.08, 0.08, 0.28]);
  [-0.18, -0.06, 0.06, 0.18].forEach((z) => cone(body, toon(0xe8e0c8), [mouthP.x + 0.06, mouthP.y + 0.07, z], [mouthP.x + 0.08, mouthP.y - 0.04, z], 0.035));

  return {
    root,
    update(t) {
      body.position.y = Math.sin(t * 1.2) * 0.02;
      arms.forEach((a, i) => { a.rotation.z = Math.sin(t * 1.2 + i) * 0.06; });
    },
  };
}

export function leviatano() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const scale = toon(0x2a4fb8);
  const belly = toon(0xffe9a8);
  const fin = toon(0x3fd0c8);
  const gold = toon(0xffd447, { glow: 0.15 });

  // corpo a S che emerge dall'acqua
  const spine = [[-0.9, -0.1, -0.2], [-0.75, 0.5, -0.15], [-0.3, 0.9, 0], [0.1, 1.1, 0.05], [0.35, 1.55, 0], [0.45, 2.0, 0]];
  const neck = chain(body, scale, spine, 0.42, 0.26);
  for (let i = 1; i < spine.length - 1; i++) ball(body, belly, [spine[i][0] + 0.12, spine[i][1], spine[i][2] + 0.18], [0.2, 0.22, 0.18]);
  // pinne dorsali
  spine.slice(0, 5).forEach(([x, y, z], i) => cone(body, fin, [x - 0.15, y + 0.15, z], [x - 0.55, y + 0.45, z], 0.14 - i * 0.012));
  // spira lontana
  chain(body, toon(0x203f96), [[0.6, -0.1, -0.7], [0.9, 0.35, -0.8], [1.25, 0.25, -0.8], [1.4, -0.1, -0.7]], 0.28, 0.2);
  // testa da drago marino
  const head = new THREE.Group();
  head.position.set(0.55, 2.15, 0);
  body.add(head);
  ball(head, scale, [0, 0, 0], [0.38, 0.28, 0.3]);
  capsule(head, scale, [0.2, -0.04, 0], [0.62, -0.12, 0], 0.2, 0.13);
  capsule(head, belly, [0.18, -0.22, 0], [0.55, -0.32, 0], 0.13, 0.08);
  [0.3, 0.4, 0.5].forEach((x) => mirror((s) => cone(head, toon(0xf4f0e6), [x, -0.17, 0.1 * s], [x + 0.01, -0.28, 0.1 * s], 0.03)));
  mirror((s) => {
    cone(head, gold, [-0.1, 0.18, 0.15 * s], [-0.5, 0.6, 0.3 * s], 0.08);
    cone(head, gold, [-0.25, 0.1, 0.2 * s], [-0.6, 0.3, 0.38 * s], 0.06);
    blade(head, fin, [-0.1, -0.05, 0.25 * s], [-0.45, 0.0, 0.5 * s], 0.12, 0.03);
    eye(head, [0.22, 0.08, 0.18 * s], [0.55, 0.2, 0.8 * s], 0.09, 0xff4a2a, { skin: 0x2a4fb8, tilt: s, glow: 1.2 });
  });
  // schiuma alla base
  const foam = toon(0xe8f8ff);
  [[-0.85, 0, -0.2, 0.55], [1.0, 0, -0.75, 0.6]].forEach(([x, y, z, r]) => ring(body, foam, [x, y, z], r, 0.06));

  return {
    root,
    update(t) {
      neck.rotation.z = Math.sin(t * 1.1) * 0.03;
      head.rotation.z = Math.sin(t * 1.4) * 0.06;
      body.position.y = Math.sin(t * 1.1) * 0.03;
    },
  };
}

// ───────── Uova ─────────

// Uovo nel colore della linea, con macchie
const EGG_COLORS = { chelotto: [0xa8dcf2, 0x2f8fd0], picchiolo: [0xe2f0c0, 0x4f9a3a], zannetta: [0xfff0b8, 0x2a3a7a] };
export function egg(formId) {
  const root = new THREE.Group();
  const [base, spot] = EGG_COLORS[formId] ?? [0xf2ead8, 0x9a8a6a];
  const shellMesh = new THREE.Mesh(EGG_GEO, toon(base));
  shellMesh.scale.set(0.9, 0.95, 0.9);
  root.add(shellMesh);
  [[0.38, 0.5, 0.18, 0.09], [-0.15, 0.72, 0.33, 0.07], [0.12, 0.3, -0.4, 0.08], [0.34, 0.78, -0.08, 0.06], [-0.36, 0.38, 0.2, 0.07]]
    .forEach(([x, y, z, r]) => ball(root, toon(spot), [x, y, z], [r, r, r * 0.4]).lookAt(x * 3, y, z * 3));
  return { root, update() {} };
}

export const MODELS_3D = {
  chelotto, magmachela, vulcarapace, corallarmo, bastiocorallo, voltachela, tesladonte,
  picchiolo, rovaquila, spinagrifo, braciuffo, cenerfenice, idrairone, tempestairone,
  zannetta, fulmivolpe, tuonolupo, braciazanna, vulcanzanna, muschivolpe, sylvolupo,
  colosso_fango, leviatano,
};
