// Logica di una singola creatura: creazione, cibo, tratti, fusione ed evoluzione.
//
// Una creatura è un oggetto semplice (salvabile in JSON):
// { uid, formId, level, stats: {hp, atk, spd}, affinity: {fuoco, acqua, natura, elettro}, traits: [] }
// I boss hanno `bossId` al posto di `formId`.

import { FORMS, BOSSES, ELEMENT_IDS, ARCHETYPES } from '../../data/creatures.js';
import { FOODS, TRAITS } from '../../data/items.js';
import { RULES } from '../../data/rules.js';

const STAT_KEYS = ['hp', 'atk', 'spd'];

const emptyAffinity = () => Object.fromEntries(ELEMENT_IDS.map((el) => [el, 0]));

export function createCreature(formId, uid) {
  const form = FORMS[formId];
  if (!form || form.stage !== 0) throw new Error(`"${formId}" non è una forma base`);
  return { uid, formId, level: 1, stats: { ...form.stats }, affinity: emptyAffinity(), traits: [] };
}

export function createBoss(bossId, uid) {
  const boss = BOSSES[bossId];
  return { uid, bossId, level: 10, stats: { ...boss.stats }, affinity: emptyAffinity(), traits: [...boss.traits] };
}

// ───────── Lettura ─────────

// La "scheda" dei dati: forma o boss
export const getDef = (c) => (c.bossId ? BOSSES[c.bossId] : FORMS[c.formId]);
export const getName = (c) => getDef(c).name;
export const getArchetype = (c) => getDef(c).archetype;
export const getStage = (c) => (c.bossId ? 2 : FORMS[c.formId].stage);

// Elemento con l'affinità più alta. A parità vince `preferred` (se è tra i pari), poi l'ordine di ELEMENT_IDS.
// Con tutte le affinità a zero restituisce null.
export function dominantAffinity(affinity, preferred = null) {
  const max = Math.max(...ELEMENT_IDS.map((el) => affinity[el]));
  if (max <= 0) return null;
  if (preferred && affinity[preferred] === max) return preferred;
  return ELEMENT_IDS.find((el) => affinity[el] === max);
}

// Elemento della creatura (conta per le sinergie)
export function getElement(c) {
  const def = getDef(c);
  if (c.bossId) return def.element;
  return dominantAffinity(c.affinity, def.element) ?? def.element;
}

// Statistiche usate in battaglia (con bonus di archetipo e tratti)
export function battleStats(c) {
  const arch = ARCHETYPES[getArchetype(c)];
  const spdBonus = c.traits.includes('scatto_fulmineo') ? TRAITS.scatto_fulmineo.params.spd : 0;
  return {
    maxHp: Math.round(c.stats.hp * (arch.hpMult ?? 1)),
    atk: c.stats.atk,
    spd: c.stats.spd + spdBonus,
  };
}

// ───────── Evoluzione ─────────

// Restituisce l'evoluzione disponibile ({ to, ... }) oppure null
export function findEvolution(c) {
  if (c.bossId) return null;
  const form = FORMS[c.formId];
  if (!form.evolutions.length) return null;
  if (c.level < RULES.stageLevels[form.stage + 1]) return null;

  if (form.stage === 0) {
    // Stadio 1: decide l'elemento dominante; se non è un ramo, si prende il primo
    const dominant = dominantAffinity(c.affinity, form.element);
    return form.evolutions.find((e) => e.element === dominant) ?? form.evolutions[0];
  }
  // Stadio 2: serve uno dei tratti della ricetta
  return form.evolutions.find((e) => e.traits.some((t) => c.traits.includes(t))) ?? null;
}

// Applica tutte le evoluzioni disponibili. Restituisce [{ from, to }] (vuoto se nessuna).
export function evolve(c) {
  const done = [];
  let evo;
  while ((evo = findEvolution(c))) {
    const from = c.formId;
    addStats(c.stats, FORMS[evo.to].bonus);
    c.formId = evo.to;
    done.push({ from, to: evo.to });
  }
  return done;
}

// ───────── Modifiche ─────────

function addStats(target, add, mult = 1) {
  for (const k of STAT_KEYS) if (add[k]) target[k] += Math.round(add[k] * mult);
}

export function scaleStats(c, mult) {
  for (const k of STAT_KEYS) c.stats[k] = Math.round(c.stats[k] * mult);
}

export function applyFood(c, foodId, statMult = 1) {
  const food = FOODS[foodId];
  addStats(c.stats, food.stats, statMult);
  c.affinity[food.element] += RULES.foodAffinityGain;
  c.level += RULES.foodLevelGain;
  return evolve(c);
}

// Controlla se un tratto si può aggiungere. Restituisce un messaggio d'errore oppure null.
export function canAddTrait(c, traitId, replaceTraitId = null) {
  if (!TRAITS[traitId]) return 'Tratto sconosciuto';
  if (c.traits.includes(traitId)) return 'La creatura ha già questo tratto';
  if (c.traits.length >= RULES.maxTraits) {
    if (!replaceTraitId) return 'Tratti al completo: scegli quale sostituire';
    if (!c.traits.includes(replaceTraitId)) return 'Il tratto da sostituire non è presente';
  }
  return null;
}

export function addTrait(c, traitId, replaceTraitId = null) {
  const error = canAddTrait(c, traitId, replaceTraitId);
  if (error) throw new Error(error);
  if (c.traits.length >= RULES.maxTraits) c.traits = c.traits.filter((t) => t !== replaceTraitId);
  c.traits.push(traitId);
  return evolve(c);
}

// Fonde un uovo nella creatura: +1 livello e +10% statistiche
export function fuseEgg(c) {
  c.level += 1;
  scaleStats(c, 1 + RULES.fusion.eggStatBonus);
  return evolve(c);
}

// Fonde `source` in `target`: trasferisce il 30% delle statistiche e i tratti indicati.
// Se i tratti superano il massimo, vengono rimossi i più vecchi del bersaglio.
export function fuseCreature(target, source, traitIds) {
  addStats(target.stats, source.stats, RULES.fusion.creatureStatShare);
  for (const t of traitIds) {
    if (!source.traits.includes(t) || target.traits.includes(t)) continue;
    target.traits.push(t);
    while (target.traits.length > RULES.maxTraits) target.traits.shift();
  }
  return evolve(target);
}
