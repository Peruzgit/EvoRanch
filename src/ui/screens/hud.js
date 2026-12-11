// Barra superiore della run: round, cuori, monete, energia, reliquie.

import { RULES } from '../../../data/rules.js';
import { RELICS } from '../../../data/relics.js';
import { BOSS_ROUNDS } from '../../../data/creatures.js';
import { html, tip } from '../dom.js';

export function hud(run) {
  const rounds = Array.from({ length: RULES.totalRounds }, (_, i) => {
    const r = i + 1;
    const cls = r < run.round ? 'done' : r === run.round ? 'current' : '';
    const boss = BOSS_ROUNDS[r];
    const label = boss ? (r === RULES.bossRound ? '👑' : '💀') : r;
    const tipText = boss ? `Round ${r}: ${r === RULES.bossRound ? 'Boss Finale' : 'Mini-Boss'}` : `Round ${r}`;
    return `<span class="round-dot ${cls} ${boss ? 'boss' : ''}" ${tip(tipText)}>${label}</span>`;
  });

  const energy = Array.from({ length: RULES.energyPerRound }, (_, i) =>
    `<span class="pip ${i < run.energy ? 'on' : ''}">⚡</span>`).join('');

  const relics = run.relics.map((id) => `<span class="relic-icon" ${tip(`${RELICS[id].name}\n${RELICS[id].desc}`)}>${RELICS[id].icon}</span>`);

  return html`
    <div class="hud">
      <div class="rounds" aria-label="Round ${run.round} di ${RULES.totalRounds}">${rounds}</div>
      <div class="resources">
        <span class="res" ${tip('Cuori: ogni sconfitta ne costa uno. A zero la run finisce.')}>❤ ${run.hearts}</span>
        <span class="res" ${tip(`Monete: si guadagnano a fine round (+1 ogni ${RULES.income.interestPer} risparmiate, max +${RULES.income.interestMax}).`)}>🪙 ${run.coins}</span>
        <span class="res energy" ${tip('Energia: ogni azione nel Ranch ne costa 1. Si ricarica a ogni round.')}>${energy}</span>
        ${relics.length ? `<span class="res relics">${relics.join('')}</span>` : ''}
      </div>
    </div>`;
}
