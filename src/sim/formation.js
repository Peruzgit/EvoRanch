// Posizionamento sulla griglia 3x2 di un lato. Riga 0 = Prima Linea, riga 1 = Seconda Linea.
// Una formazione è un oggetto { [uid]: { row, col } }.

import { RULES } from '../../data/rules.js';
import { getArchetype } from './creature.js';

// Ordine di riempimento delle colonne: prima il centro
const COL_ORDER = [1, 0, 2];

const PREFERRED_ROW = { tank: 0, assassino: 0, tiratore: 1 };

export function isCellFree(formation, row, col, exceptUid = null) {
  return !Object.entries(formation).some(([uid, p]) => uid !== exceptUid && p.row === row && p.col === col);
}

export function findFreeCell(formation, preferredRow = 0) {
  const rows = preferredRow === 0 ? [0, 1] : [1, 0];
  for (const row of rows) {
    for (const col of COL_ORDER) {
      if (col < RULES.grid.cols && isCellFree(formation, row, col)) return { row, col };
    }
  }
  return null;
}

// Aggiunge una creatura alla formazione nella cella migliore per il suo archetipo
export function autoPlace(formation, creature) {
  const cell = findFreeCell(formation, PREFERRED_ROW[getArchetype(creature)] ?? 0);
  if (cell) formation[creature.uid] = cell;
  return cell;
}

// Formazione automatica per una squadra intera (usata per i nemici)
export function autoFormation(team) {
  const formation = {};
  // prima i Tank, così prendono la Prima Linea
  const order = [...team].sort((a, b) => (getArchetype(a) === 'tank' ? -1 : 0) - (getArchetype(b) === 'tank' ? -1 : 0));
  order.forEach((c) => autoPlace(formation, c));
  return formation;
}

// Sposta una creatura; se la cella è occupata, le due creature si scambiano di posto
export function moveInFormation(formation, uid, row, col) {
  if (row < 0 || row >= RULES.grid.rows || col < 0 || col >= RULES.grid.cols) return false;
  const current = formation[uid];
  if (!current) return false;
  const occupant = Object.keys(formation).find((u) => u !== uid && formation[u].row === row && formation[u].col === col);
  if (occupant) formation[occupant] = { ...current };
  formation[uid] = { row, col };
  return true;
}
