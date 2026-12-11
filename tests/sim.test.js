// Test della simulazione. Esegui con:  ddev exec npm test
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { createRngState, rng, seedFromString } from '../src/sim/rng.js';
import { createCreature, applyFood, addTrait, fuseEgg, getElement, getStage } from '../src/sim/creature.js';
import { autoFormation, moveInFormation } from '../src/sim/formation.js';
import { activeSynergies } from '../src/sim/synergies.js';
import { simulateBattle } from '../src/sim/battle.js';
import { createRun, buyItem, rerollShop, goToArena, startBattle, continueRun, fuseCreatures } from '../src/sim/run.js';
import { playRun } from '../tools/bot.js';
import { RULES } from '../data/rules.js';

// Nutre una creatura n volte con lo stesso cibo
const feed = (c, food, n) => { for (let i = 0; i < n; i++) applyFood(c, food); return c; };

describe('RNG', () => {
  test('stesso seed → stessa sequenza', () => {
    const a = rng(createRngState(42));
    const b = rng(createRngState(42));
    for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
  });
  test('seed diversi → sequenze diverse', () => {
    assert.notEqual(rng(createRngState(1)).next(), rng(createRngState(2)).next());
  });
  test('int resta nei limiti', () => {
    const r = rng(createRngState(7));
    for (let i = 0; i < 1000; i++) {
      const n = r.int(3, 5);
      assert.ok(n >= 3 && n <= 5);
    }
  });
  test('seedFromString è stabile', () => {
    assert.equal(seedFromString('evoranch'), seedFromString('evoranch'));
  });
});

describe('Evoluzione', () => {
  test('Chelotto + Fuoco → Magmachela al livello 3', () => {
    const c = createCreature('chelotto', 'x');
    applyFood(c, 'bacca_magma');
    assert.equal(c.formId, 'chelotto');
    applyFood(c, 'bacca_magma');
    assert.equal(c.level, 3);
    assert.equal(c.formId, 'magmachela');
  });

  test('Chelotto + Acqua → Corallarmo, + Elettro → Voltachela', () => {
    assert.equal(feed(createCreature('chelotto', 'a'), 'alga_abissale', 2).formId, 'corallarmo');
    assert.equal(feed(createCreature('chelotto', 'b'), 'quarzo_volt', 2).formId, 'voltachela');
  });

  test('elemento non previsto → primo ramo', () => {
    // Chelotto non ha un ramo Natura: prende il primo (Magmachela)
    assert.equal(feed(createCreature('chelotto', 'x'), 'muschio_antico', 2).formId, 'magmachela');
  });

  test('lo Stadio 2 richiede il tratto della ricetta', () => {
    const c = feed(createCreature('chelotto', 'x'), 'bacca_magma', 5);
    assert.equal(c.level, 6);
    assert.equal(c.formId, 'magmachela'); // senza tratto resta allo Stadio 1
    addTrait(c, 'guscio_duro');           // tratto sbagliato
    assert.equal(c.formId, 'magmachela');
    addTrait(c, 'colpo_critico');         // tratto della ricetta
    assert.equal(c.formId, 'vulcarapace');
    assert.equal(getStage(c), 2);
  });

  test("l'evoluzione aggiunge i bonus di statistiche", () => {
    const c = createCreature('picchiolo', 'x');
    const atkBefore = c.stats.atk;
    feed(c, 'bacca_magma', 2); // +3 +3 dal cibo, +4 dal Braciuffo
    assert.equal(c.formId, 'braciuffo');
    assert.equal(c.stats.atk, atkBefore + 6 + 4);
  });

  test("l'elemento segue l'affinità dominante", () => {
    const c = createCreature('chelotto', 'x');
    assert.equal(getElement(c), 'acqua'); // nessuna affinità → elemento base
    applyFood(c, 'quarzo_volt');
    assert.equal(getElement(c), 'elettro');
  });

  test('massimo 2 tratti', () => {
    const c = createCreature('zannetta', 'x');
    addTrait(c, 'colpo_critico');
    addTrait(c, 'guscio_duro');
    assert.throws(() => addTrait(c, 'rigenerazione'));
    addTrait(c, 'rigenerazione', 'guscio_duro');
    assert.deepEqual(c.traits, ['colpo_critico', 'rigenerazione']);
  });

  test("fondere un uovo dà +1 livello e +10% statistiche", () => {
    const c = createCreature('chelotto', 'x');
    fuseEgg(c);
    assert.equal(c.level, 2);
    assert.equal(c.stats.hp, 44);
  });
});

describe('Formazione e sinergie', () => {
  test('i Tank vanno in Prima Linea, i Tiratori in Seconda', () => {
    const team = [createCreature('picchiolo', 's'), createCreature('chelotto', 'g')];
    const f = autoFormation(team);
    assert.equal(f.g.row, 0);
    assert.equal(f.s.row, 1);
  });

  test('spostare su una cella occupata scambia le creature', () => {
    const f = { a: { row: 0, col: 0 }, b: { row: 1, col: 2 } };
    moveInFormation(f, 'a', 1, 2);
    assert.deepEqual(f, { a: { row: 1, col: 2 }, b: { row: 0, col: 0 } });
  });

  test('2 Fuoco attiva Furia Ardente, Fuoco+Elettro Tempesta di Plasma', () => {
    const fire1 = feed(createCreature('chelotto', 'a'), 'bacca_magma', 1);
    const fire2 = feed(createCreature('zannetta', 'b'), 'bacca_magma', 1);
    assert.deepEqual(activeSynergies([fire1, fire2]).map((s) => s.id), ['furia_ardente']);
    const volt = createCreature('zannetta', 'c'); // elettro di base
    assert.deepEqual(activeSynergies([fire1, volt]).map((s) => s.id), ['tempesta_plasma']);
  });
});

describe('Battaglia', () => {
  const side = (...creatures) => ({ team: creatures, formation: autoFormation(creatures) });

  test('è deterministica: stesso seed → stessi eventi', () => {
    const make = () => [
      side(createCreature('chelotto', 'a'), createCreature('zannetta', 'b')),
      side(createCreature('picchiolo', 'c'), createCreature('zannetta', 'd')),
    ];
    const [p1, e1] = make();
    const [p2, e2] = make();
    assert.deepEqual(simulateBattle(p1, e1, 123).events, simulateBattle(p2, e2, 123).events);
  });

  test('una squadra molto più forte vince', () => {
    const strong = feed(createCreature('chelotto', 'a'), 'bacca_magma', 5);
    const weak = createCreature('picchiolo', 'b');
    const result = simulateBattle(side(strong), side(weak), 1);
    assert.equal(result.winner, 'player');
    assert.equal(result.reason, 'ko');
  });

  test('non modifica le creature originali', () => {
    const c = createCreature('chelotto', 'a');
    const copy = JSON.parse(JSON.stringify(c));
    simulateBattle(side(c), side(createCreature('zannetta', 'b')), 5);
    assert.deepEqual(c, copy);
  });

  test('finisce sempre con un evento "end"', () => {
    const result = simulateBattle(side(createCreature('chelotto', 'a')), side(createCreature('chelotto', 'b')), 9);
    assert.equal(result.events.at(-1).type, 'end');
    assert.ok(result.steps <= RULES.battle.maxActions);
  });
});

describe('Run', () => {
  test('inizia con 3 cuori, 10 monete, 3 energia e lo starter', () => {
    const run = createRun({ seed: 1 });
    assert.equal(run.hearts, 3);
    assert.equal(run.coins, 10);
    assert.equal(run.energy, 3);
    assert.equal(run.team.length, 1);
    assert.equal(run.team[0].formId, 'chelotto');
    assert.equal(run.shop.length, 3);
  });

  test('comprare un cibo costa monete ed energia', () => {
    const run = createRun({ seed: 1 });
    run.shop[0] = { category: 'food', id: 'bacca_magma', price: 2, sold: false };
    const res = buyItem(run, 0, { targetUid: run.team[0].uid });
    assert.ok(res.ok);
    assert.equal(run.coins, 8);
    assert.equal(run.energy, 2);
    assert.equal(run.team[0].level, 2);
    assert.equal(buyItem(run, 0, { targetUid: run.team[0].uid }).ok, false); // già venduto
  });

  test('un acquisto fallito non modifica la run', () => {
    const run = createRun({ seed: 1 });
    run.shop[0] = { category: 'food', id: 'bacca_magma', price: 2, sold: false };
    run.energy = 0;
    const before = JSON.stringify(run);
    assert.equal(buyItem(run, 0, { targetUid: run.team[0].uid }).error, 'Energia insufficiente');
    assert.equal(JSON.stringify(run), before);
  });

  test('il reroll costa 2 monete', () => {
    const run = createRun({ seed: 1 });
    assert.ok(rerollShop(run).ok);
    assert.equal(run.coins, 8);
  });

  test('schiudere oltre 4 creature è vietato', () => {
    const run = createRun({ seed: 1 });
    run.coins = 100;
    run.energy = 100;
    for (let i = 0; i < 4; i++) {
      run.shop[0] = { category: 'egg', id: 'zannetta', price: 4, sold: false };
      buyItem(run, 0, { mode: 'hatch' });
    }
    assert.equal(run.team.length, 4);
    assert.equal(Object.keys(run.formation).length, 4);
  });

  test('fondere una creatura trasferisce un tratto e la rimuove', () => {
    const run = createRun({ seed: 1 });
    run.coins = 100;
    run.shop[0] = { category: 'egg', id: 'zannetta', price: 4, sold: false };
    const { hatched } = buyItem(run, 0, { mode: 'hatch' });
    hatched.traits.push('colpo_critico');
    const target = run.team[0];
    assert.ok(fuseCreatures(run, hatched.uid, target.uid, 'colpo_critico').ok);
    assert.equal(run.team.length, 1);
    assert.deepEqual(target.traits, ['colpo_critico']);
    assert.equal(run.formation[hatched.uid], undefined);
  });

  test('una sconfitta toglie un cuore, ogni round dà monete', () => {
    const run = createRun({ seed: 1 });
    run.team[0].stats = { hp: 1, atk: 1, spd: 1 }; // creatura debolissima
    goToArena(run);
    const coins = run.coins;
    const res = startBattle(run);
    assert.equal(res.won, false);
    assert.equal(run.hearts, 2);
    assert.equal(run.coins, coins + res.income);
    continueRun(run);
    assert.equal(run.round, 2);
    assert.equal(run.phase, 'ranch');
    assert.equal(run.energy, RULES.energyPerRound);
  });

  test("gli avversari si vedono entrando nell'Arena e restano gli stessi", async () => {
    const { backToRanch } = await import('../src/sim/run.js');
    const run = createRun({ seed: 3 });
    const first = goToArena(run).enemy;
    assert.ok(first.team.length >= 1);
    backToRanch(run);
    const again = goToArena(run).enemy;
    assert.deepEqual(again, first);
    startBattle(run);
    assert.equal(run.upcoming, null);
  });

  test('stesso seed e stesse scelte → stessa run', () => {
    const a = playRun(createRun({ seed: 77 }));
    const b = playRun(createRun({ seed: 77 }));
    assert.deepEqual(a, b);
  });

  test('100 run giocate dal bot arrivano tutte a una fine valida', () => {
    for (let seed = 0; seed < 100; seed++) {
      const run = playRun(createRun({ seed }));
      assert.ok(['victory', 'gameover'].includes(run.phase), `seed ${seed}: fase finale "${run.phase}"`);
      assert.ok(run.team.length >= 1 && run.team.length <= RULES.maxTeam);
      assert.ok(run.relics.length <= RULES.relicRounds.length);
    }
  });
});
