// Schermata iniziale: scelta dello starter e avvio della run.

import { FORMS, STARTERS, ARCHETYPES, ELEMENTS } from '../../../data/creatures.js';
import { spriteImg } from '../../render/creatureArt.js';
import { html, tip } from '../dom.js';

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

      <div class="how-steps">
        ${[
          ['🍒', 'Nutri', 'Trascina i cibi sulle creature: +1 livello e affinità elementale. Ogni azione costa 1 ⚡.'],
          ['✨', 'Evolvi', 'A Lv 3 e Lv 6 le creature evolvono: la forma dipende dall\'affinità dominante e dai tratti.'],
          ['🗺', 'Schiera', 'Trascina le creature tra Prima e Seconda Linea e cerca le sinergie di elemento.'],
          ['⚔', 'Combatti', 'La battaglia è automatica. Hai 3 ❤: batti il Boss del round 10 per vincere!'],
        ].map(([icon, name, desc], i) => `${i ? '<span class="how-arrow">➜</span>' : ''}<div class="how-step" ${tip(desc)}><span>${icon}</span><b>${name}</b></div>`)}
      </div>
    </section>`;
}
