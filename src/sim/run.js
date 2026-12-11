// Stato e regole di una run completa (10 round).
//
// La run è un oggetto semplice salvabile in JSON. Le funzioni "azione" la modificano e restituiscono
//   { ok: true, ...dettagli }   oppure   { ok: false, error: 'messaggio per il giocatore' }
// Se un'azione fallisce, la run NON viene modificata.
//
// Fasi:  ranch → (goToArena) → formation → (startBattle) → result → (continueRun) → relic? → ranch ...
//        fino a 'victory' oppure 'gameover'.

import { FORMS, STARTERS } from '../../data/creatures.js';
import { RELICS } from '../../data/relics.js';
import { RULES } from '../../data/rules.js';
import { createRngState, rng } from './rng.js';
import { createCreature, applyFood, addTrait, canAddTrait, fuseEgg, fuseCreature } from './creature.js';
import { rollShop } from './shop.js';
import { autoPlace, moveInFormation } from './formation.js';
import { generateEnemies } from './enemies.js';
import { simulateBattle } from './battle.js';
import { relicSum, relicHas, relicValue } from './relicEffects.js';

const ok = (extra = {}) => ({ ok: true, ...extra });
const fail = (error) => ({ ok: false, error });

export function createRun({ seed, starter = STARTERS[0].form }) {
  const run = {
    version: 1,
    seed,
    rng: createRngState(seed),
    round: 1,
    phase: 'ranch',
    hearts: RULES.startHearts,
    coins: RULES.startCoins,
    energy: RULES.energyPerRound,
    team: [],
    formation: {},
    nextUid: 1,
    shop: [],
    rerollsThisRound: 0,
    relics: [],
    relicChoices: null,
    lastBattle: null,
    discovered: [],
    history: [],
    maxRound: 1,
    upcoming: null, // avversari del round, generati entrando nell'Arena
  };
  hatch(run, starter);
  rollShop(run);
  return run;
}

// ───────── Utilità ─────────

export const findCreature = (run, uid) => run.team.find((c) => c.uid === uid) ?? null;

function discover(run, formId) {
  if (formId && !run.discovered.includes(formId)) run.discovered.push(formId);
}

function hatch(run, formId) {
  const c = createCreature(formId, `c${run.nextUid++}`);
  run.team.push(c);
  autoPlace(run.formation, c);
  discover(run, formId);
  return c;
}

function recordEvolutions(run, evolutions) {
  evolutions.forEach((e) => discover(run, e.to));
  return evolutions;
}

// Energia necessaria per un'azione su una categoria di oggetto
export function energyCost(run, category) {
  if (category === 'egg') return relicValue(run, 'eggEnergyCost', RULES.shop.actionEnergyCost);
  return RULES.shop.actionEnergyCost;
}

// ───────── Azioni del Ranch ─────────

// action: food → { targetUid } · mutation → { targetUid, replaceTraitId? } · egg → { mode: 'hatch' } | { mode: 'fuse', targetUid }
export function buyItem(run, slotIndex, action = {}) {
  if (run.phase !== 'ranch') return fail('Puoi comprare solo nel Ranch');
  const slot = run.shop[slotIndex];
  if (!slot || slot.sold) return fail('Oggetto non disponibile');
  if (run.coins < slot.price) return fail('Monete insufficienti');
  const cost = energyCost(run, slot.category);
  if (run.energy < cost) return fail('Energia insufficiente');

  const target = action.targetUid ? findCreature(run, action.targetUid) : null;
  let evolutions = [];
  let hatched = null;

  if (slot.category === 'food') {
    if (!target) return fail('Scegli una creatura da nutrire');
    evolutions = applyFood(target, slot.id, relicValue(run, 'foodStatMult', 1));
  } else if (slot.category === 'mutation') {
    if (!target) return fail('Scegli una creatura da mutare');
    const error = canAddTrait(target, slot.id, action.replaceTraitId);
    if (error) return fail(error);
    evolutions = addTrait(target, slot.id, action.replaceTraitId);
  } else if (slot.category === 'egg') {
    if (action.mode === 'hatch') {
      if (run.team.length >= RULES.maxTeam) return fail(`Squadra al completo (max ${RULES.maxTeam})`);
      hatched = hatch(run, slot.id);
    } else if (action.mode === 'fuse') {
      if (!target) return fail('Scegli la creatura in cui fondere l\'uovo');
      evolutions = fuseEgg(target);
    } else {
      return fail('Scegli se schiudere o fondere l\'uovo');
    }
  }

  run.coins -= slot.price;
  run.energy -= cost;
  slot.sold = true;
  return ok({ evolutions: recordEvolutions(run, evolutions), hatched });
}

// Fonde la creatura `sourceUid` dentro `targetUid` (la prima sparisce). Costa 1 Energia.
export function fuseCreatures(run, sourceUid, targetUid, traitId = null) {
  if (run.phase !== 'ranch') return fail('Puoi fondere solo nel Ranch');
  if (sourceUid === targetUid) return fail('Scegli due creature diverse');
  const source = findCreature(run, sourceUid);
  const target = findCreature(run, targetUid);
  if (!source || !target) return fail('Creatura non trovata');
  if (run.energy < RULES.shop.actionEnergyCost) return fail('Energia insufficiente');

  // Con l'Amuleto della Sintesi passano tutti i tratti; altrimenti quello scelto (o il primo)
  const allTraits = relicHas(run, 'fusionAllTraits');
  if (!allTraits && traitId && !source.traits.includes(traitId)) return fail('La creatura sacrificata non ha quel tratto');
  const traits = allTraits ? [...source.traits] : [traitId ?? source.traits[0]].filter(Boolean);

  const evolutions = fuseCreature(target, source, traits);
  run.team = run.team.filter((c) => c.uid !== sourceUid);
  delete run.formation[sourceUid];
  run.energy -= RULES.shop.actionEnergyCost;
  return ok({ evolutions: recordEvolutions(run, evolutions) });
}

export function rerollShop(run) {
  if (run.phase !== 'ranch') return fail('Puoi rinnovare lo shop solo nel Ranch');
  if (run.coins < RULES.shop.rerollCost) return fail('Monete insufficienti');
  run.coins -= RULES.shop.rerollCost;
  run.rerollsThisRound++;
  rollShop(run);
  return ok();
}

// ───────── Formazione e battaglia ─────────

// Entrando nell'Arena si scoprono gli avversari del round. Vengono generati una sola volta per round:
// tornare al Ranch e rientrare non li cambia.
export function goToArena(run) {
  if (run.phase !== 'ranch') return fail('Fase non valida');
  if (!run.upcoming || run.upcoming.round !== run.round) {
    const r = rng(run.rng);
    const enemy = generateEnemies(run.round, r);
    run.upcoming = { round: run.round, enemy, seed: r.int(0, 0x7fffffff) };
  }
  run.phase = 'formation';
  return ok({ enemy: run.upcoming.enemy });
}

export function backToRanch(run) {
  if (run.phase !== 'formation') return fail('Fase non valida');
  run.phase = 'ranch';
  return ok();
}

export function moveCreature(run, uid, row, col) {
  if (run.phase !== 'ranch' && run.phase !== 'formation') return fail('Non puoi spostare ora');
  return moveInFormation(run.formation, uid, row, col) ? ok() : fail('Posizione non valida');
}

export function startBattle(run) {
  if (run.phase !== 'formation') return fail('Prima schiera la squadra');
  const { enemy, seed } = run.upcoming;
  run.upcoming = null;
  const result = simulateBattle({ team: run.team, formation: run.formation }, enemy, seed);
  const won = result.winner === 'player';

  // Monete: base + interessi sui risparmi + reliquie
  const interest = Math.min(RULES.income.interestMax, Math.floor(run.coins / RULES.income.interestPer));
  const income = (won ? RULES.income.win : RULES.income.loss) + interest + relicSum(run, 'incomeBonus');
  run.coins += income;
  if (!won) run.hearts -= 1;

  run.history.push({ round: run.round, won, enemies: enemy.team.map((c) => c.formId ?? c.bossId) });
  run.lastBattle = { round: run.round, won, income, result };
  run.phase = 'result';
  return ok({ won, income, result });
}

// Dopo aver visto il risultato: game over, vittoria, scelta reliquia o round successivo
export function continueRun(run) {
  if (run.phase !== 'result') return fail('Fase non valida');
  const { won, round } = run.lastBattle;

  if (run.hearts <= 0) {
    run.phase = 'gameover';
    return ok({ phase: run.phase });
  }
  if (won && round === RULES.totalRounds) {
    run.phase = 'victory';
    return ok({ phase: run.phase });
  }
  if (won && RULES.relicRounds.includes(round)) {
    const available = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
    if (available.length) {
      run.relicChoices = rng(run.rng).shuffle(available).slice(0, RULES.relicChoices);
      run.phase = 'relic';
      return ok({ phase: run.phase });
    }
  }
  nextRound(run, won);
  return ok({ phase: run.phase });
}

export function chooseRelic(run, relicId) {
  if (run.phase !== 'relic' || !run.relicChoices.includes(relicId)) return fail('Reliquia non disponibile');
  run.relics.push(relicId);
  const relic = RELICS[relicId];
  if (relic.instant && relic.effect.hearts) run.hearts += relic.effect.hearts;
  run.relicChoices = null;
  nextRound(run, true);
  return ok();
}

// Si avanza sempre di round, tranne al boss finale: se perdi, lo riaffronti (finché hai cuori).
function nextRound(run, won) {
  if (won || run.round < RULES.totalRounds) run.round++;
  run.maxRound = Math.max(run.maxRound, run.round);
  run.energy = RULES.energyPerRound;
  run.rerollsThisRound = 0;
  run.phase = 'ranch';
  rollShop(run);
}

// Riepilogo di fine run (per la schermata finale e la meta-progressione)
export function runSummary(run) {
  return {
    victory: run.phase === 'victory',
    roundReached: run.maxRound,
    wins: run.history.filter((h) => h.won).length,
    losses: run.history.filter((h) => !h.won).length,
    team: run.team.map((c) => ({ formId: c.formId, level: c.level, traits: [...c.traits] })),
    relics: [...run.relics],
    discovered: [...run.discovered],
    stagesReached: Math.max(...run.team.map((c) => FORMS[c.formId].stage)),
  };
}
