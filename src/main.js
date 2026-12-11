// Punto di ingresso. Per ora (step 2) mostra un'anteprima dei dati di gioco
// per verificare che tutti i moduli si carichino correttamente.

import { ELEMENTS, ARCHETYPES, FORMS, BOSSES } from '../data/creatures.js';
import { FOODS, TRAITS } from '../data/items.js';
import { RELICS } from '../data/relics.js';
import { SYNERGIES } from '../data/synergies.js';
import { validateData } from './sim/validateData.js';

const app = document.getElementById('app');

// Piccolo helper per creare HTML in modo leggibile.
// Nota: usiamo solo dati nostri (non input dell'utente), quindi innerHTML è sicuro.
const html = (strings, ...values) => strings.reduce((acc, s, i) => acc + s + (values[i] ?? ''), '');

function statsText(s) {
  if (!s) return '';
  return ['hp', 'atk', 'spd'].filter((k) => s[k]).map((k) => `${k.toUpperCase()} ${s[k]}`).join(' · ');
}

function recipeText(evo) {
  if (evo.element) return `${ELEMENTS[evo.element].icon} affinità ${ELEMENTS[evo.element].name} dominante`;
  return `tratto: ${evo.traits.map((t) => TRAITS[t].name).join(' o ')}`;
}

function formCard(form) {
  const el = ELEMENTS[form.element];
  const recipes = form.evolutions
    .map((e) => `<p>→ <b>${FORMS[e.to].name}</b>: ${recipeText(e)}</p>`)
    .join('');
  return html`
    <div class="card" data-element="${form.element}">
      <h3>${form.name}</h3>
      <span class="tag">${el.icon} ${el.name}</span>
      <span class="tag">Stadio ${form.stage}</span>
      <span class="tag">${ARCHETYPES[form.archetype].name}</span>
      <p class="stats">${form.stage === 0 ? statsText(form.stats) : '+ ' + statsText(form.bonus)}</p>
      <p>${form.desc}</p>
      ${recipes}
    </div>`;
}

function render() {
  const errors = validateData();
  const status = errors.length
    ? `<p class="status-error">⚠ ${errors.length} errori nei dati (vedi console)</p>`
    : `<p class="status-ok">✓ Dati caricati e coerenti: ${Object.keys(FORMS).length} forme, ${Object.keys(BOSSES).length} boss.</p>`;
  errors.forEach((e) => console.error('[dati]', e));

  const lines = ['gloop', 'semino', 'zippit'];
  const lineSections = lines.map((line) => {
    const forms = Object.values(FORMS).filter((f) => f.line === line).sort((a, b) => a.stage - b.stage);
    return html`
      <section class="panel">
        <h2>Linea ${FORMS[line].name}</h2>
        <div class="grid">${forms.map(formCard).join('')}</div>
      </section>`;
  }).join('');

  const simpleList = (title, items, extra = () => '') => html`
    <section class="panel">
      <h2>${title}</h2>
      <div class="grid">
        ${items.map((it) => `<div class="card" data-element="${it.element ?? ''}">
          <h3>${it.icon ?? ''} ${it.name}</h3>${extra(it)}<p>${it.desc}</p></div>`).join('')}
      </div>
    </section>`;

  app.innerHTML = html`
    <section class="panel">
      <h2>Anteprima dati</h2>
      ${status}
      <p class="notice">Questa pagina verrà sostituita dal gioco vero negli step successivi.</p>
    </section>
    ${lineSections}
    ${simpleList('Cibi', Object.values(FOODS))}
    ${simpleList('Mutazioni', Object.values(TRAITS), (t) => `<span class="tag">${t.type}</span>`)}
    ${simpleList('Sinergie', SYNERGIES)}
    ${simpleList('Reliquie', Object.values(RELICS))}
    ${simpleList('Boss', Object.values(BOSSES), (b) => `<p class="stats">${statsText(b.stats)}</p>`)}
  `;
}

render();
