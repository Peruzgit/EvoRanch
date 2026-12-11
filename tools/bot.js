// Un "giocatore automatico" semplice, usato dai test e dallo script di bilanciamento.
// Non è intelligente: serve a verificare che una run arrivi in fondo senza errori
// e a stimare quanto è difficile il gioco.

import { RULES } from '../data/rules.js';
import { FOODS } from '../data/items.js';
import { buyItem, rerollShop, energyCost, goToArena, startBattle, continueRun, chooseRelic } from '../src/sim/run.js';
import { dominantAffinity } from '../src/sim/creature.js';

function bestFoodTarget(run, foodId) {
  const el = FOODS[foodId].element;
  // preferisce le creature di livello basso e con la stessa affinità dominante
  return [...run.team].sort((a, b) => {
    const score = (c) => c.level - (dominantAffinity(c.affinity) === el ? 2 : 0);
    return score(a) - score(b);
  })[0];
}

function tryBuy(run, i) {
  const slot = run.shop[i];
  if (slot.category === 'egg') {
    if (run.team.length < RULES.maxTeam) return buyItem(run, i, { mode: 'hatch' });
    const weakest = [...run.team].sort((a, b) => a.level - b.level)[0];
    return buyItem(run, i, { mode: 'fuse', targetUid: weakest.uid });
  }
  if (slot.category === 'mutation') {
    const target = run.team.find((c) => c.traits.length < RULES.maxTraits && !c.traits.includes(slot.id));
    return target ? buyItem(run, i, { targetUid: target.uid }) : { ok: false };
  }
  return buyItem(run, i, { targetUid: bestFoodTarget(run, slot.id).uid });
}

export function playRanch(run) {
  for (let guard = 0; guard < 20; guard++) {
    let bought = false;
    // priorità: uova (se c'è posto), poi mutazioni, poi cibo
    const order = ['egg', 'mutation', 'food'];
    const slots = run.shop
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => !s.sold && s.price <= run.coins && energyCost(run, s.category) <= run.energy)
      .sort((a, b) => order.indexOf(a.s.category) - order.indexOf(b.s.category));
    for (const { i } of slots) {
      if (tryBuy(run, i).ok) { bought = true; break; }
    }
    if (bought) continue;
    if (run.energy > 0 && run.rerollsThisRound < 1 && run.coins >= RULES.shop.rerollCost + 3) {
      rerollShop(run);
      continue;
    }
    break;
  }
}

// Gioca una run intera. Restituisce la run finale.
export function playRun(run) {
  for (let guard = 0; guard < 100 && run.phase !== 'victory' && run.phase !== 'gameover'; guard++) {
    if (run.phase === 'ranch') {
      playRanch(run);
      goToArena(run);
    } else if (run.phase === 'formation') {
      startBattle(run);
    } else if (run.phase === 'result') {
      continueRun(run);
    } else if (run.phase === 'relic') {
      chooseRelic(run, run.relicChoices[0]);
    }
  }
  return run;
}
