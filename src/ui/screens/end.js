// Fine run: vittoria o game over, con il riepilogo.

import { FORMS } from '../../../data/creatures.js';
import { RELICS } from '../../../data/relics.js';
import { RULES } from '../../../data/rules.js';
import { runSummary } from '../../sim/run.js';
import { spriteImg } from '../../render/creatureArt.js';
import { html, esc } from '../dom.js';
import { traitChip } from '../format.js';

export function endScreen({ run }) {
  const s = runSummary(run);
  return html`
    <section class="panel end-screen ${s.victory ? 'win' : 'lose'}">
      <h2 class="result-title">${s.victory ? '👑 Campione del Torneo!' : '☠ Game Over'}</h2>
      <p>${s.victory ? 'Hai sconfitto il Leviatano Primordiale!' : `La tua run si è fermata al round ${s.roundReached} di ${RULES.totalRounds}.`}</p>
      <div class="summary-stats">
        <span>Round raggiunto: <b>${s.roundReached}</b></span>
        <span>Vittorie: <b>${s.wins}</b></span>
        <span>Sconfitte: <b>${s.losses}</b></span>
        <span>Forme scoperte: <b>${s.discovered.length}</b></span>
      </div>
      <h3>Squadra finale</h3>
      <div class="mini-team">
        ${s.team.map((c) => `<div class="mini-unit">${spriteImg(FORMS[c.formId], 'mid')}<small>${FORMS[c.formId].name} · Lv ${c.level}</small><div class="chips">${c.traits.map(traitChip).join('')}</div></div>`)}
      </div>
      ${s.relics.length ? `<h3>Reliquie</h3><p>${s.relics.map((id) => `${RELICS[id].icon} ${RELICS[id].name}`).join(' · ')}</p>` : ''}
      <p class="notice">Seed della run: <code>${esc(run.seedLabel ?? run.seed)}</code></p>
      <button class="btn primary" data-action="to-title">Torna al menu</button>
    </section>`;
}
