// Test dei dati di gioco. Si eseguono con Node (dentro DDEV):  ddev exec npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateData } from '../src/sim/validateData.js';
import { FORMS } from '../data/creatures.js';

test('i dati di gioco sono coerenti', () => {
  assert.deepEqual(validateData(), []);
});

test('ci sono 3 linee evolutive da 7 forme ciascuna', () => {
  const byLine = {};
  for (const f of Object.values(FORMS)) byLine[f.line] = (byLine[f.line] ?? 0) + 1;
  assert.deepEqual(byLine, { chelotto: 7, picchiolo: 7, zannetta: 7 });
});
