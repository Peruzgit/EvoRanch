// Lettura degli effetti delle reliquie possedute nella run.

import { RELICS } from '../../data/relics.js';

// Somma un effetto numerico su tutte le reliquie (es. incomeBonus). 0 se assente.
export function relicSum(run, key) {
  return run.relics.reduce((sum, id) => sum + (typeof RELICS[id].effect[key] === 'number' ? RELICS[id].effect[key] : 0), 0);
}

// true se almeno una reliquia ha l'effetto
export function relicHas(run, key) {
  return run.relics.some((id) => key in RELICS[id].effect);
}

// Valore dell'effetto della prima reliquia che lo possiede, altrimenti `fallback`
export function relicValue(run, key, fallback) {
  const id = run.relics.find((r) => key in RELICS[r].effect);
  return id ? RELICS[id].effect[key] : fallback;
}
