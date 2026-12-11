// Calcolo delle sinergie attive per una squadra.

import { SYNERGIES } from '../../data/synergies.js';
import { getElement } from './creature.js';

// Conta le creature per elemento: { fuoco: 2, acqua: 1, ... }
export function countElements(team) {
  const counts = {};
  for (const c of team) {
    const el = getElement(c);
    counts[el] = (counts[el] ?? 0) + 1;
  }
  return counts;
}

// Restituisce le sinergie (oggetti di data/synergies.js) attive per la squadra
export function activeSynergies(team) {
  const counts = countElements(team);
  return SYNERGIES.filter((s) => Object.entries(s.requires).every(([el, n]) => (counts[el] ?? 0) >= n));
}
