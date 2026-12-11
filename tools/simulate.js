// Script di bilanciamento: gioca tante run con il bot e stampa le statistiche.
// Uso:  ddev exec node tools/simulate.js [numero_run]

import { createRun } from '../src/sim/run.js';
import { playRun } from './bot.js';
import { RULES } from '../data/rules.js';

const N = Number(process.argv[2] ?? 500);
const lossesByRound = {};
const endRound = {};
let victories = 0;

for (let i = 0; i < N; i++) {
  const run = playRun(createRun({ seed: 1000 + i }));
  if (run.phase === 'victory') victories++;
  endRound[run.maxRound] = (endRound[run.maxRound] ?? 0) + 1;
  for (const h of run.history) if (!h.won) lossesByRound[h.round] = (lossesByRound[h.round] ?? 0) + 1;
}

const pct = (n) => `${((n / N) * 100).toFixed(1)}%`;
console.log(`Run simulate: ${N}`);
console.log(`Vittorie: ${victories} (${pct(victories)})`);
console.log('\nRound  sconfitte   run terminate qui');
for (let r = 1; r <= RULES.totalRounds; r++) {
  const l = lossesByRound[r] ?? 0;
  const e = endRound[r] ?? 0;
  console.log(`${String(r).padStart(5)}  ${String(l).padStart(9)}   ${String(e).padStart(6)}`);
}
