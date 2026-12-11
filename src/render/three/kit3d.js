// Kit per costruire creature 3D "toon" con three.js.
// Le creature sono fatte di forme semplici (ellissoidi, capsule affusolate, coni) unite insieme:
// l'ombreggiatura a bande (MeshToonMaterial) e il contorno (OutlineEffect) danno il look da videogioco moderno.
// Convenzioni: Y verso l'alto, la creatura guarda verso +X, i piedi stanno a y = 0, unità ≈ metri "di gioco".

import * as THREE from '../../../vendor/three/three.module.min.js';

export { THREE };

// ───────── Materiali ─────────

// Rampa di luce a 4 gradini: ombra profonda, ombra, luce, luce piena
let gradient = null;
function toonGradient() {
  if (!gradient) {
    const steps = new Uint8Array([70, 140, 215, 255]);
    gradient = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.generateMipmaps = false;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const matCache = new Map();

// Materiale toon. glow > 0 = la parte emette luce propria (lava, occhi, scariche)
export function toon(color, { glow = 0, outline = true } = {}) {
  const key = `${color}|${glow}|${outline}`;
  if (!matCache.has(key)) {
    const m = new THREE.MeshToonMaterial({
      color,
      gradientMap: toonGradient(),
      emissive: glow ? color : 0x000000,
      emissiveIntensity: glow,
    });
    m.userData.outlineParameters = { thickness: 0.0045, color: [0.06, 0.04, 0.08], alpha: 1, visible: outline };
    matCache.set(key, m);
  }
  return matCache.get(key);
}

// Materiale che non riceve luce (riflessi degli occhi, fiamme)
export function unlit(color, { additive = false, opacity = 1 } = {}) {
  const m = new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1 || additive,
    opacity,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !additive && opacity >= 1,
  });
  m.userData.outlineParameters = { visible: false };
  return m;
}

// ───────── Geometrie riusate ─────────

const SPHERE = new THREE.SphereGeometry(1, 40, 28);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true);
const CONE = new THREE.ConeGeometry(1, 1, 28);
const UP = new THREE.Vector3(0, 1, 0);
// profilo di una fiamma (raggio, altezza) fatto ruotare attorno all'asse: una goccia con la punta mossa
const FLAME_GEO = new THREE.LatheGeometry(
  [[0, 0], [0.32, 0.06], [0.5, 0.3], [0.46, 0.6], [0.3, 0.95], [0.14, 1.3], [0.04, 1.6], [0, 1.7]].map(([r, y]) => new THREE.Vector2(r, y)),
  28,
);
const v3 = (p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p));

function add(parent, mesh) {
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// Ellissoide: posizione, raggi [x, y, z], rotazione [x, y, z] in radianti
export function ball(parent, material, pos, radii = [1, 1, 1], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(SPHERE, material);
  m.position.copy(v3(pos));
  m.scale.set(...(typeof radii === 'number' ? [radii, radii, radii] : radii));
  m.rotation.set(...rot);
  return add(parent, m);
}

// Capsula affusolata da a (raggio r0) a b (raggio r1): braccia, zampe, colli, code
export function capsule(parent, material, a, b, r0, r1 = r0) {
  const A = v3(a);
  const B = v3(b);
  const dir = B.clone().sub(A);
  const len = dir.length();
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(r1, r0, len, 28, 1, true);
  const cyl = new THREE.Mesh(geo, material);
  cyl.position.copy(A).addScaledVector(dir, 0.5);
  cyl.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  add(g, cyl);
  ball(g, material, A, r0);
  ball(g, material, B, r1);
  parent.add(g);
  return g;
}

// Catena di capsule lungo più punti, con raggi che sfumano da r0 a r1 (code, colli)
export function chain(parent, material, pts, r0, r1) {
  const g = new THREE.Group();
  for (let i = 0; i < pts.length - 1; i++) {
    const ra = r0 + ((r1 - r0) * i) / (pts.length - 1);
    const rb = r0 + ((r1 - r0) * (i + 1)) / (pts.length - 1);
    capsule(g, material, pts[i], pts[i + 1], ra, rb);
  }
  parent.add(g);
  return g;
}

// Cono dalla base al vertice: corna, spuntoni, denti, artigli
export function cone(parent, material, base, tip, r) {
  const A = v3(base);
  const dir = v3(tip).sub(A);
  const m = new THREE.Mesh(CONE, material);
  m.scale.set(r, dir.length(), r);
  m.position.copy(A).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return add(parent, m);
}

// Tronco di cono (vulcani, bobine, torri)
export function frustum(parent, material, pos, rBottom, rTop, h) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 28), material);
  m.position.copy(v3(pos));
  return add(parent, m);
}

// ───────── Occhi ─────────

// Occhio da predatore appoggiato alla superficie della testa.
// normal = direzione verso cui "guarda" la superficie in quel punto.
// angry inclina l'arcata sopraccigliare verso il muso (tilt: +1 occhio destro, -1 sinistro).
export function eye(parent, pos, normal, size, iris, { skin, slit = true, tilt = 1, glow = 0.6 } = {}) {
  const g = new THREE.Group();
  g.position.copy(v3(pos));
  g.lookAt(g.position.clone().add(v3(normal)));
  parent.add(g);
  // bulbo: iride luminosa a mandorla
  ball(g, toon(iris, { glow }), [0, 0, 0], [size, size * 0.72, size * 0.45]);
  // pupilla
  ball(g, unlit(0x0a0608), [0, 0, size * 0.36], slit ? [size * 0.16, size * 0.62, size * 0.12] : [size * 0.42, size * 0.42, size * 0.12]);
  // riflesso
  ball(g, unlit(0xffffff), [-size * 0.3, size * 0.28, size * 0.42], [size * 0.16, size * 0.13, size * 0.05]);
  // arcata sopraccigliare inclinata: rende lo sguardo minaccioso
  if (skin) {
    const brow = ball(g, toon(skin), [size * 0.1 * tilt, size * 0.78, size * 0.12], [size * 1.3, size * 0.3, size * 0.45]);
    brow.rotation.z = -0.32 * tilt;
  }
  return g;
}

// ───────── Effetti ─────────

// Fiamma: due gocce luminose sovrapposte, senza contorno. Si anima con flicker()
export function flame(parent, pos, size, { outer = 0xff6a1a, inner = 0xffe066, lean = 0 } = {}) {
  const g = new THREE.Group();
  g.position.copy(v3(pos));
  g.rotation.z = -lean;
  const drop = (mat, s, y) => {
    const m = new THREE.Mesh(FLAME_GEO, mat);
    m.scale.setScalar(s);
    m.position.y = y - s * 0.2;
    g.add(m);
  };
  drop(unlit(outer, { opacity: 0.9 }), size, 0);
  drop(unlit(inner, { opacity: 0.95 }), size * 0.55, size * 0.05);
  g.userData.flame = { size, seed: Math.random() * 10 };
  parent.add(g);
  return g;
}

export function flicker(root, t) {
  root.traverse((o) => {
    const f = o.userData.flame;
    if (!f) return;
    const k = 1 + Math.sin(t * 14 + f.seed) * 0.08 + Math.sin(t * 23 + f.seed * 2) * 0.05;
    o.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
  });
}

// Saetta piatta e luminosa
export function bolt(parent, pos, size, color = 0xffe14a, rotZ = 0) {
  const s = new THREE.Shape();
  [[-0.1, 1], [0.45, 0.15], [0.08, 0.1], [0.3, -1], [-0.45, -0.05], [-0.05, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  geo.center();
  const m = new THREE.Mesh(geo, toon(color, { glow: 0.8 }));
  m.scale.setScalar(size);
  m.position.copy(v3(pos));
  m.rotation.z = rotZ;
  return add(parent, m);
}

// Punto sulla superficie di un ellissoide (centro c, raggi r) nella direzione d: per appoggiare dettagli
export function onSurface(c, r, d, lift = 0) {
  const n = new THREE.Vector3(...d).normalize();
  return new THREE.Vector3(c[0] + n.x * (r[0] + lift), c[1] + n.y * (r[1] + lift), c[2] + n.z * (r[2] + lift));
}

// Ellissoide allungato da a a b: penne, foglie, petali, placche.
// width = larghezza, thick = spessore (asse z locale): per le penne è sottile.
export function blade(parent, material, a, b, width, thick = width * 0.25) {
  const A = v3(a);
  const B = v3(b);
  const dir = B.clone().sub(A);
  const m = ball(parent, material, A.clone().addScaledVector(dir, 0.5), [dir.length() / 2, width, thick]);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.normalize());
  return m;
}

// Anello (bobine elettriche, corone)
export function ring(parent, material, pos, r, tube, rot = [Math.PI / 2, 0, 0]) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 32), material);
  m.position.copy(v3(pos));
  m.rotation.set(...rot);
  return add(parent, m);
}

// Uovo: profilo tornito
export const EGG_GEO = new THREE.LatheGeometry(
  [[0, 0], [0.3, 0.04], [0.46, 0.2], [0.5, 0.45], [0.44, 0.75], [0.28, 0.98], [0, 1.08]].map(([r, y]) => new THREE.Vector2(r, y)),
  32,
);
