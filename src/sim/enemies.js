// Generazione delle squadre nemiche. Usa le stesse regole delle creature del giocatore:
// un nemico "di livello 5" è una creatura base nutrita 4 volte, quindi evolve in modo coerente.

import { BASE_FORM_IDS, BOSS_ROUNDS, ELEMENT_IDS } from '../../data/creatures.js';
import { FOODS, TRAITS } from '../../data/items.js';
import { RULES } from '../../data/rules.js';
import { createCreature, createBoss, applyFood, addTrait, scaleStats } from './creature.js';
import { autoFormation } from './formation.js';

const FOOD_BY_ELEMENT = Object.fromEntries(
  ELEMENT_IDS.map((el) => [el, Object.values(FOODS).find((f) => f.element === el).id]),
);

function makeEnemyCreature(r, uid, { level, round, statMult = 1 }) {
  const c = createCreature(r.pick(BASE_FORM_IDS), uid);
  const focus = r.pick(ELEMENT_IDS);
  // Il 75% dei cibi è dell'elemento "preferito": i nemici hanno un'identità chiara
  for (let i = 1; i < level; i++) {
    applyFood(c, FOOD_BY_ELEMENT[r.chance(0.75) ? focus : r.pick(ELEMENT_IDS)]);
  }
  const traitCount = round >= 8 ? 2 : round >= 4 ? 1 : 0;
  const traits = r.shuffle(Object.keys(TRAITS)).slice(0, traitCount);
  traits.forEach((t) => addTrait(c, t));
  scaleStats(c, statMult);
  return c;
}

// Restituisce { team, formation } per il round indicato
export function generateEnemies(round, r) {
  let n = 0;
  const nextUid = () => `e${n++}`;
  const team = [];

  const bossCfg = BOSS_ROUNDS[round];
  if (bossCfg) {
    team.push(createBoss(bossCfg.boss, nextUid()));
    for (let i = 0; i < bossCfg.minions; i++) {
      team.push(makeEnemyCreature(r, nextUid(), { level: bossCfg.minionLevel, round }));
    }
  } else {
    const wave = RULES.enemyWaves[round];
    for (let i = 0; i < wave.count; i++) {
      team.push(makeEnemyCreature(r, nextUid(), { level: wave.level, round, statMult: wave.statMult }));
    }
  }
  return { team, formation: autoFormation(team) };
}
