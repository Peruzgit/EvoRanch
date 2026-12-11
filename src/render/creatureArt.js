// Facciata unica per disegnare creature e uova, nelle scene (canvas) e nelle schede (HTML).
// Usa i modelli 3D se il browser supporta WebGL; altrimenti ripiega sui vecchi sprite pixel,
// così il gioco funziona comunque.

import { FORMS } from '../../data/creatures.js';
import * as px from './sprites.js';
import { has3D, renderModel, portraitUrl } from './three/spriteRenderer.js';

// Lato (in px, a scala 1) del riquadro che contiene una creatura nelle scene
export const artSize = () => (has3D() ? 66 : px.SPRITE_SIZE);

const zoomOf = (def) => (def.boss ? 1.5 : 1);
const EGG_ZOOM = 0.62;

// ───────── Schede HTML ─────────

export const spriteUrl = (def) => (has3D() ? portraitUrl(def.id, zoomOf(def)) : px.getSpriteUrl(def));
export const eggUrl = (formId) => (has3D() ? portraitUrl(`egg:${formId}`, EGG_ZOOM) : px.getEggUrl(formId));

export function spriteImg(def, cls = '') {
  return `<img class="sprite ${has3D() ? 'art3d' : ''} ${cls}" src="${spriteUrl(def)}" alt="${def.name}">`;
}

export function eggImg(formId, cls = '') {
  return `<img class="sprite ${has3D() ? 'art3d' : ''} ${cls}" src="${eggUrl(formId)}" alt="Uovo di ${FORMS[formId].name}">`;
}

// ───────── Scene canvas ─────────

let scratch = null;
// Copia `src` nel rettangolo, eventualmente specchiata; flash (0..1) = lampo bianco sopra la sagoma
function place(ctx, src, x, y, w, h, mirror, flash) {
  ctx.save();
  if (mirror) {
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(x, y);
  }
  ctx.drawImage(src, 0, 0, w, h);
  if (flash > 0) {
    if (!scratch) scratch = document.createElement('canvas');
    scratch.width = src.width;
    scratch.height = src.height;
    const s = scratch.getContext('2d');
    s.drawImage(src, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = '#ffffff';
    s.fillRect(0, 0, scratch.width, scratch.height);
    ctx.globalAlpha *= Math.min(1, flash);
    ctx.drawImage(scratch, 0, 0, w, h);
  }
  ctx.restore();
}

// Disegna una creatura animata nel rettangolo (x, y, w, h).
// view: 'front' (guarda a sinistra) | 'back' (di spalle, guarda a destra). t in millisecondi.
// pixelMirror: specchiatura da usare con i vecchi sprite pixel, se diversa da mirror
export function drawCreature(ctx, def, { x, y, w, h, view = 'front', t = 0, mirror = false, flash = 0, blink = false, pixelMirror }) {
  if (has3D()) {
    ctx.imageSmoothingEnabled = true;
    const src = renderModel(def.id, { view, t: t / 1000, zoom: zoomOf(def) });
    if (src) place(ctx, src, x, y, w, h, mirror, flash);
    return;
  }
  // ripiego pixel: lo sprite "di spalle" guarda a sinistra, quindi va specchiato
  ctx.imageSmoothingEnabled = false;
  const variant = blink && view === 'front' ? 'blink' : view;
  place(ctx, px.getSpriteCanvas(def, variant), x, y, w, h, pixelMirror ?? (mirror !== (view === 'back')), flash);
}

export function drawEggArt(ctx, formId, { x, y, w, h }) {
  if (has3D()) {
    ctx.imageSmoothingEnabled = true;
    const src = renderModel(`egg:${formId}`, { view: 'front', zoom: EGG_ZOOM });
    if (src) place(ctx, src, x, y, w, h, false, 0);
    return;
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(px.getEggCanvas(formId), x, y, w, h);
}

// I modelli 3D si animano da soli: il "respiro" 2D serve solo agli sprite pixel
export const needs2DBreath = () => !has3D();
