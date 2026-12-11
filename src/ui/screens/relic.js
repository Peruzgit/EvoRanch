// Scelta della reliquia dopo una vittoria nei round 2, 4, 6, 8.

import { RELICS } from '../../../data/relics.js';
import { html } from '../dom.js';
import { hud } from './hud.js';

export function relicScreen({ run }) {
  return html`
    ${hud(run)}
    <section class="panel relic-screen">
      <h2>Scegli una Reliquia</h2>
      <p class="notice">Le reliquie modificano le regole per il resto della run.</p>
      <div class="relic-choices">
        ${run.relicChoices.map((id) => {
          const r = RELICS[id];
          return `<button class="relic-card" data-action="relic" data-id="${id}">
            <span class="relic-big">${r.icon}</span><b>${r.name}</b><p>${r.desc}</p></button>`;
        })}
      </div>
    </section>`;
}
