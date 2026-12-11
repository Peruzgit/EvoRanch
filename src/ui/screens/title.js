// Schermata iniziale: scelta dello starter e avvio della run.

import { FORMS, STARTERS, ARCHETYPES, ELEMENTS } from '../../../data/creatures.js';
import { spriteImg } from '../../render/sprites.js';
import { html } from '../dom.js';

// `isUnlocked(starter)` arriva dalla meta-progressione (step 6)
export function titleScreen({ isUnlocked }) {
  const cards = STARTERS.map((s) => {
    const f = FORMS[s.form];
    const unlocked = isUnlocked(s);
    return html`
      <button class="starter ${unlocked ? '' : 'locked'}" data-action="new-run" data-starter="${s.form}" ${unlocked ? '' : 'disabled'}>
        ${spriteImg(f, 'big')}
        <b>${unlocked ? f.name : '???'}</b>
        <small>${unlocked ? `${ELEMENTS[f.element].icon} ${ARCHETYPES[f.archetype].name.split(' /')[0]}` : `🔒 ${s.unlockDesc}`}</small>
      </button>`;
  });

  return html`
    <section class="title-screen">
      <h2 class="title-logo">Evo<span>Ranch</span></h2>
      <p class="subtitle">Alleva, fai evolvere e porta le tue creature alla vittoria in 10 round di torneo.</p>

      <div class="panel">
        <h2>Scegli la tua creatura iniziale</h2>
        <div class="starters">${cards}</div>
        <details class="seed-box">
          <summary>Opzioni avanzate</summary>
          <label>Seed (facoltativo, per rigiocare la stessa run):
            <input id="seed-input" type="text" maxlength="40" placeholder="es. drago42" autocomplete="off">
          </label>
        </details>
      </div>

      <div class="panel how-to">
        <h2>Come si gioca</h2>
        <ol>
          <li><b>Ranch</b>: hai 3 ⚡ Energia per round. Ogni oggetto dello shop costa monete 🪙 e 1 ⚡.</li>
          <li><b>Cibi</b>: +1 livello e affinità elementale. A Lv 3 e Lv 6 la creatura evolve: la forma dipende dall'affinità dominante e dai tratti.</li>
          <li><b>Arena</b>: le creature combattono da sole. Schiera bene la Prima e la Seconda Linea e cerca le sinergie di elemento.</li>
          <li>Hai 3 ❤ cuori: ogni sconfitta ne costa uno. Batti il Boss del round 10 per vincere!</li>
        </ol>
      </div>
    </section>`;
}
