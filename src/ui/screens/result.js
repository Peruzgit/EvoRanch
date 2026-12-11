// Esito della battaglia (versione testuale; allo step 5 arriverà l'arena animata).

import { FORMS, BOSSES } from '../../../data/creatures.js';
import { SYNERGIES } from '../../../data/synergies.js';
import { spriteImg } from '../../render/creatureArt.js';
import { html } from '../dom.js';
import { hud } from './hud.js';
import { eventText } from '../battleLog.js';

const unitDef = (u) => (u.bossId ? BOSSES[u.bossId] : FORMS[u.formId]);

function teamRow(units, final) {
  return units.map((u) => {
    const end = final.find((f) => f.id === u.id);
    return `<div class="mini-unit ${end.alive ? '' : 'ko'}">${spriteImg(unitDef(u), 'mid')}<small>${u.name}</small><small>❤ ${end.hp}/${end.maxHp}</small></div>`;
  }).join('');
}

export function resultScreen({ run }) {
  const { won, income, result } = run.lastBattle;
  const player = result.initialUnits.filter((u) => u.side === 'player');
  const enemy = result.initialUnits.filter((u) => u.side === 'enemy');
  const syn = (ids) => ids.map((id) => SYNERGIES.find((s) => s.id === id).name).join(', ') || 'nessuna';
  const log = result.events.map((e) => eventText(e, result.initialUnits)).filter(Boolean);

  return html`
    ${hud(run)}
    <section class="panel result ${won ? 'win' : 'lose'}">
      <h2 class="result-title">${won ? '🏆 Vittoria!' : '☠ Sconfitta'}</h2>
      <p>Round ${run.lastBattle.round} · +${income} 🪙 ${won ? '' : '· −1 ❤'}</p>
      <div class="versus">
        <div><h3>La tua squadra</h3><div class="mini-team">${teamRow(player, result.finalUnits)}</div><small>Sinergie: ${syn(result.synergies.player)}</small></div>
        <div class="vs">VS</div>
        <div><h3>Avversari</h3><div class="mini-team">${teamRow(enemy, result.finalUnits)}</div><small>Sinergie: ${syn(result.synergies.enemy)}</small></div>
      </div>
      <details class="battle-log">
        <summary>Cronaca della battaglia (${result.steps} azioni)</summary>
        <ol>${log.map((l) => `<li>${l}</li>`)}</ol>
      </details>
      <button class="btn primary" data-action="continue">Continua ▶</button>
    </section>`;
}
