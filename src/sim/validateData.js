// Controlla che i dati di gioco siano coerenti (riferimenti esistenti, ricette valide, ecc.).
// Restituisce un array di messaggi di errore: vuoto = tutto ok.
// È una funzione pura: la usano sia la pagina (console) sia i test Node.

import { ELEMENTS, ARCHETYPES, FORMS, BOSSES, BOSS_ROUNDS, STARTERS } from '../../data/creatures.js';
import { FOODS, TRAITS } from '../../data/items.js';
import { RELICS } from '../../data/relics.js';
import { SYNERGIES } from '../../data/synergies.js';
import { RULES } from '../../data/rules.js';

export function validateData() {
  const errors = [];
  const err = (msg) => errors.push(msg);

  for (const [key, form] of Object.entries(FORMS)) {
    if (form.id !== key) err(`Forma "${key}": id diverso dalla chiave ("${form.id}")`);
    if (!ELEMENTS[form.element]) err(`Forma "${key}": elemento sconosciuto "${form.element}"`);
    if (!ARCHETYPES[form.archetype]) err(`Forma "${key}": archetipo sconosciuto "${form.archetype}"`);
    if (form.stage === 0 && !form.stats) err(`Forma base "${key}": mancano le stats`);
    if (form.stage > 0 && !form.bonus) err(`Forma "${key}": manca il bonus di evoluzione`);

    for (const evo of form.evolutions) {
      const target = FORMS[evo.to];
      if (!target) { err(`Forma "${key}": evolve in "${evo.to}" che non esiste`); continue; }
      if (target.line !== form.line) err(`Forma "${key}" → "${evo.to}": linea diversa`);
      if (target.stage !== form.stage + 1) err(`Forma "${key}" → "${evo.to}": stadio non consecutivo`);
      if (form.stage === 0 && !ELEMENTS[evo.element]) err(`Forma "${key}" → "${evo.to}": elemento ricetta non valido`);
      if (form.stage === 1) {
        if (!evo.traits?.length) err(`Forma "${key}" → "${evo.to}": ricetta senza tratti`);
        for (const t of evo.traits ?? []) if (!TRAITS[t]) err(`Forma "${key}" → "${evo.to}": tratto sconosciuto "${t}"`);
      }
    }
  }

  // Ogni forma evoluta deve essere raggiungibile da una forma base
  const reachable = new Set();
  const visit = (id) => {
    if (reachable.has(id) || !FORMS[id]) return;
    reachable.add(id);
    FORMS[id].evolutions.forEach((e) => visit(e.to));
  };
  Object.values(FORMS).filter((f) => f.stage === 0).forEach((f) => visit(f.id));
  for (const id of Object.keys(FORMS)) if (!reachable.has(id)) err(`Forma "${id}": non raggiungibile da nessuna forma base`);

  const formCount = Object.keys(FORMS).length;
  if (formCount < 12) err(`Servono almeno 12 forme, trovate ${formCount}`);

  for (const [key, boss] of Object.entries(BOSSES)) {
    if (!ELEMENTS[boss.element]) err(`Boss "${key}": elemento sconosciuto`);
    if (!ARCHETYPES[boss.archetype]) err(`Boss "${key}": archetipo sconosciuto`);
    for (const t of boss.traits ?? []) if (!TRAITS[t]) err(`Boss "${key}": tratto sconosciuto "${t}"`);
  }
  for (const [round, cfg] of Object.entries(BOSS_ROUNDS)) {
    if (!BOSSES[cfg.boss]) err(`Round ${round}: boss "${cfg.boss}" inesistente`);
  }

  // Ogni round deve avere un'ondata normale oppure un boss
  for (let r = 1; r <= RULES.totalRounds; r++) {
    if (!RULES.enemyWaves[r] && !BOSS_ROUNDS[r]) err(`Round ${r}: nessun nemico definito`);
  }

  for (const s of STARTERS) {
    if (FORMS[s.form]?.stage !== 0) err(`Starter "${s.form}": non è una forma base`);
  }

  for (const food of Object.values(FOODS)) {
    if (!ELEMENTS[food.element]) err(`Cibo "${food.id}": elemento sconosciuto`);
  }

  for (const syn of SYNERGIES) {
    for (const el of Object.keys(syn.requires)) if (!ELEMENTS[el]) err(`Sinergia "${syn.id}": elemento sconosciuto "${el}"`);
  }

  if (Object.keys(RELICS).length < RULES.relicChoices) err('Meno reliquie di quante se ne offrono per scelta');

  return errors;
}
