// Renderer 3D "a sprite": un solo contesto WebGL nascosto disegna, una creatura alla volta,
// il modello 3D animato su una tela quadrata. Le scene 2D (Arena, pascolo) copiano subito
// quella tela al posto giusto. Così le creature sono vere 3D, ma tutto il resto del gioco
// (barre, effetti, trascinamenti) resta com'era.

import { THREE } from './kit3d.js';
import { OutlineEffect } from '../../../vendor/three/OutlineEffect.js';
import { MODELS_3D, egg } from './creatures3d.js';

const SIZE = 256; // risoluzione di ogni fotogramma
const FRAME = 3.3; // lato (in unità del mondo) dell'inquadratura di una creatura normale

// Da che lato si vede la creatura. Il modello guarda verso +X; la telecamera guarda verso -Z.
//   front: tre quarti, guarda verso sinistra (avversari, pascolo)
//   back:  di spalle, guarda verso destra e in profondità (la tua squadra in Arena)
const VIEWS = { front: -2.45, back: 0.75 };

let state; // { renderer, outline, scene, camera } oppure null se WebGL non c'è

function init() {
  if (state !== undefined) return state;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
    const outline = new OutlineEffect(renderer, { defaultThickness: 0.006, defaultColor: [0.06, 0.04, 0.08] });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x6a5a48, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.5);
    sun.position.set(-3, 6, 6);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xcfe6ff, 1.3);
    rim.position.set(4, 3, -5);
    scene.add(rim);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
    state = { renderer, outline, scene, camera, canvas };
  } catch {
    state = null;
  }
  return state;
}

export const has3D = () => init() !== null;

const models = new Map();
function model(id) {
  if (!models.has(id)) {
    const make = id.startsWith('egg:') ? () => egg(id.slice(4)) : MODELS_3D[id];
    if (!make) return null;
    models.set(id, make());
  }
  return models.get(id);
}

// Inquadra la scena: zoom > 1 allarga il campo (per i boss, più grandi)
function frame(zoom) {
  const { camera } = state;
  const half = (FRAME * zoom) / 2;
  camera.left = -half;
  camera.right = half;
  camera.top = half;
  camera.bottom = -half;
  // la telecamera guarda il centro dell'inquadratura, leggermente dall'alto (circa 15°)
  const cy = half - 0.08 * zoom;
  camera.position.set(0, cy + 2.7, 10);
  camera.lookAt(0, cy, 0);
  camera.updateProjectionMatrix();
}

// La prima volta che un modello si vede da un lato, ne misuriamo l'ingombro:
// lo centriamo in orizzontale e, se è troppo largo per l'inquadratura, lo rimpiccioliamo.
const fits = new Map();
function fit(m, key, zoom) {
  if (!m.baseScale) m.baseScale = m.root.scale.x;
  if (!fits.has(key)) {
    m.root.scale.setScalar(m.baseScale);
    m.root.position.x = 0;
    m.update(0);
    m.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m.root);
    const width = box.max.x - box.min.x;
    const k = Math.min(1, (FRAME * zoom * 0.92) / width);
    fits.set(key, { k, dx: -((box.max.x + box.min.x) / 2) * k });
  }
  const f = fits.get(key);
  m.root.scale.setScalar(m.baseScale * f.k);
  m.root.position.x = f.dx;
}

// Disegna il modello `id` e restituisce la tela WebGL: va copiata SUBITO (drawImage / toDataURL),
// perché il fotogramma successivo la sovrascrive.
export function renderModel(id, { view = 'front', t = 0, zoom = 1 } = {}) {
  if (!init()) return null;
  const m = model(id);
  if (!m) return null;
  const { scene, outline } = state;
  const rotY = VIEWS[view] ?? VIEWS.front;
  m.root.rotation.y = rotY;
  fit(m, `${id}:${view}:${zoom}`, zoom);
  m.update(t);
  scene.add(m.root);
  frame(zoom);
  outline.render(scene, state.camera);
  scene.remove(m.root);
  return state.canvas;
}

// Ritratto statico (per le schede HTML): un fotogramma in posa, salvato come immagine
const portraits = new Map();
export function portraitUrl(id, zoom = 1) {
  const key = `${id}:${zoom}`;
  if (!portraits.has(key)) {
    const c = renderModel(id, { view: 'front', t: 0.4, zoom });
    if (!c) return null;
    portraits.set(key, c.toDataURL('image/png'));
  }
  return portraits.get(key);
}

export const FRAME_SIZE = SIZE;
