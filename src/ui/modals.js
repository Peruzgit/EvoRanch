// Finestre modali: evoluzione, sostituzione di un tratto, conferma della fusione.

import { FORMS } from '../../data/creatures.js';
import { TRAITS } from '../../data/items.js';
import { relicHas } from '../sim/relicEffects.js';
import { spriteImg } from '../render/sprites.js';
import { html } from './dom.js';
import { traitChip } from './format.js';

function frame(title, body, { closable = true } = {}) {
  return html`
    <div class="modal-backdrop" ${closable ? 'data-action="cancel"' : ''}>
      <div class="modal panel" role="dialog" aria-modal="true" data-action="noop">
        <h2>${title}</h2>
        ${body}
      </div>
    </div>`;
}

export function modalHtml(modal, run) {
  if (!modal) return '';

  if (modal.type === 'evolution') {
    const body = modal.evolutions.map(({ from, to }) => html`
      <div class="evo-row">
        ${spriteImg(FORMS[from], 'big')}<span class="evo-arrow">➜</span>${spriteImg(FORMS[to], 'big glow')}
      </div>
      <p><b>${FORMS[from].name}</b> si è evoluto in <b>${FORMS[to].name}</b>!</p>
      <p class="notice">${FORMS[to].desc}</p>`).join('');
    return frame('✨ Evoluzione!', `${body}<button class="btn primary" data-action="cancel">Fantastico!</button>`);
  }

  if (modal.type === 'replace-trait') {
    const c = run.team.find((x) => x.uid === modal.uid);
    const incoming = TRAITS[run.shop[modal.index].id];
    return frame('Tratti al completo', html`
      <p>${FORMS[c.formId].name} ha già ${c.traits.length} tratti. Quale vuoi sostituire con <b>${incoming.icon} ${incoming.name}</b>?</p>
      <div class="choice-list">
        ${c.traits.map((t) => `<button class="btn" data-action="replace-trait" data-index="${modal.index}" data-uid="${c.uid}" data-replace="${t}">Sostituisci ${TRAITS[t].icon} ${TRAITS[t].name}</button>`)}
      </div>
      <button class="btn ghost" data-action="cancel">Annulla</button>`);
  }

  if (modal.type === 'confirm-fuse') {
    const source = run.team.find((x) => x.uid === modal.sourceUid);
    const target = run.team.find((x) => x.uid === modal.targetUid);
    const all = relicHas(run, 'fusionAllTraits');
    const sName = FORMS[source.formId].name;
    const tName = FORMS[target.formId].name;
    let choices;
    if (all || source.traits.length <= 1) {
      const passing = source.traits.length ? source.traits.map(traitChip).join(' ') : 'nessun tratto';
      choices = `<p>Tratti trasferiti: ${passing}</p>
        <button class="btn primary" data-action="confirm-fuse" data-source="${source.uid}" data-target="${target.uid}">🧬 Conferma fusione</button>`;
    } else {
      choices = `<p>Scegli il tratto da trasferire:</p><div class="choice-list">${source.traits.map((t) =>
        `<button class="btn" data-action="confirm-fuse" data-source="${source.uid}" data-target="${target.uid}" data-trait="${t}">${TRAITS[t].icon} ${TRAITS[t].name}</button>`).join('')}</div>`;
    }
    return frame('Fusione', html`
      <div class="evo-row">${spriteImg(FORMS[source.formId], 'big')}<span class="evo-arrow">➜</span>${spriteImg(FORMS[target.formId], 'big')}</div>
      <p><b>${sName}</b> verrà sacrificato: <b>${tName}</b> riceverà il 30% delle sue statistiche.</p>
      ${choices}
      <button class="btn ghost" data-action="cancel">Annulla</button>`);
  }

  return '';
}
