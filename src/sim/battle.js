// Simulazione del combattimento automatico. È DETERMINISTICA: stesse squadre + stesso seed = stessa battaglia.
//
// Non disegna niente: produce una lista di EVENTI che la grafica (step 5) riprodurrà come animazione.
// Tipi di evento (ogni evento ha `type` e `step` = numero dell'azione in corso):
//   synergy  { side, synergyId }
//   aoe      { side, targets: [{ id, damage, absorbed }] }    danno ad area iniziale
//   shield   { id, amount }                                   scudo ottenuto
//   heal     { id, amount }
//   attack   { source, target, damage, absorbed, crit, ranged, ability }
//   reflect  { source, target, damage }                       danno rimandato da Pelle Spinosa
//   ability  { id, abilityId }
//   phase2   { id, element, heal }                            seconda fase del boss
//   fatigue  {}                                               inizia la Furia dell'Arena (danni crescenti)
//   death    { id }
//   end      { winner, reason: 'ko'|'timeout' }

import { ARCHETYPES, BOSSES } from '../../data/creatures.js';
import { TRAITS } from '../../data/items.js';
import { RULES } from '../../data/rules.js';
import { createRngState, rng } from './rng.js';
import { battleStats, getArchetype, getElement, getName } from './creature.js';
import { activeSynergies } from './synergies.js';

const B = RULES.battle;

// Crea le "unità" di battaglia a partire dalle creature (le creature originali non vengono modificate)
function makeUnits(side, team, formation) {
  return team
    .filter((c) => formation[c.uid])
    .map((c) => {
      const s = battleStats(c);
      return {
        id: `${side}:${c.uid}`,
        side,
        uid: c.uid,
        name: getName(c),
        formId: c.formId ?? null,
        level: c.level,
        bossId: c.bossId ?? null,
        element: getElement(c),
        archetype: getArchetype(c),
        traits: [...c.traits],
        row: formation[c.uid].row,
        col: formation[c.uid].col,
        maxHp: s.maxHp,
        hp: s.maxHp,
        atk: s.atk,
        spd: s.spd,
        shield: 0,
        healPerAction: 0,
        gauge: c.traits.includes('scatto_fulmineo') ? B.gaugeMax : 0,
        energy: 0,
        alive: true,
        phase2Done: false,
      };
    });
}

const snapshot = (u) => ({ ...u, traits: [...u.traits] });

export function simulateBattle(player, enemy, seed) {
  const r = rng(createRngState(seed));
  const events = [];
  let step = 0;
  const emit = (e) => events.push({ step, ...e });

  const units = [...makeUnits('player', player.team, player.formation), ...makeUnits('enemy', enemy.team, enemy.formation)];
  const sideUnits = (side) => units.filter((u) => u.side === side && u.alive);
  const opponents = (u) => sideUnits(u.side === 'player' ? 'enemy' : 'player');

  // ───── Sinergie di inizio battaglia ─────
  const synergies = {
    player: activeSynergies(player.team.filter((c) => player.formation[c.uid])),
    enemy: activeSynergies(enemy.team.filter((c) => enemy.formation[c.uid])),
  };
  const aoeQueue = [];
  for (const side of ['player', 'enemy']) {
    for (const syn of synergies[side]) {
      emit({ type: 'synergy', side, synergyId: syn.id });
      const { type, value } = syn.effect;
      for (const u of sideUnits(side)) {
        if (type === 'atkMult') u.atk = Math.round(u.atk * (1 + value));
        if (type === 'spdMult') u.spd = Math.round(u.spd * (1 + value));
        if (type === 'hpMult') { u.maxHp = Math.round(u.maxHp * (1 + value)); u.hp = u.maxHp; }
        if (type === 'healPerAction') u.healPerAction += value;
      }
      // lo scudo si calcola dopo eventuali bonus HP
      if (type === 'shieldPct') aoeQueue.push(() => sideUnits(side).forEach((u) => {
        const amount = Math.round(u.maxHp * value);
        u.shield += amount;
        emit({ type: 'shield', id: u.id, amount });
      }));
      if (type === 'openingAoe') aoeQueue.push(() => {
        const targets = sideUnits(side === 'player' ? 'enemy' : 'player').map((t) => {
          const shieldBefore = t.shield;
          const damage = dealDamage(null, t, value);
          return { id: t.id, damage, absorbed: shieldBefore - t.shield };
        });
        emit({ type: 'aoe', side, targets });
        targets.forEach(({ id }) => checkDeath(units.find((u) => u.id === id)));
      });
    }
  }
  const initialUnits = units.map(snapshot);

  // ───── Funzioni di combattimento ─────

  // Applica danno a `target` (scudo, Guscio Duro). Restituisce il danno effettivo agli HP.
  function dealDamage(source, target, raw) {
    let dmg = raw;
    if (target.traits.includes('guscio_duro')) dmg = Math.max(1, dmg - TRAITS.guscio_duro.params.flatReduction);
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    const hpDamage = dmg - absorbed;
    target.hp = Math.max(0, target.hp - hpDamage);
    target.energy = Math.min(B.energyMax, target.energy + B.energyOnHit);
    return hpDamage;
  }

  function checkDeath(u) {
    if (u.alive && u.hp <= 0) {
      u.alive = false;
      emit({ type: 'death', id: u.id });
    }
  }

  function checkPhase2(u) {
    const p2 = u.bossId && BOSSES[u.bossId].phase2;
    if (!p2 || u.phase2Done || !u.alive || u.hp > u.maxHp * p2.atHpPct) return;
    u.phase2Done = true;
    const heal = Math.round(u.maxHp * p2.healPct);
    u.hp = Math.min(u.maxHp, u.hp + heal);
    u.element = p2.element;
    u.atk += p2.atkBonus;
    emit({ type: 'phase2', id: u.id, element: p2.element, heal });
  }

  // Distanza "di griglia" tra due unità di lati opposti
  const distance = (a, b) => Math.abs(a.col - b.col) + a.row + b.row;
  const byDistanceThenId = (u) => (a, b) => distance(u, a) - distance(u, b) || a.row - b.row || a.col - b.col;

  function chooseTarget(u) {
    const foes = opponents(u);
    if (!foes.length) return null;
    const arch = ARCHETYPES[u.archetype];
    if (arch.targeting === 'lowestHp') {
      return [...foes].sort((a, b) => a.hp - b.hp || a.row - b.row || a.col - b.col)[0];
    }
    let pool = foes;
    if (arch.range === 'mischia') {
      const front = foes.filter((f) => f.row === 0);
      if (front.length) pool = front;
    }
    return [...pool].sort(byDistanceThenId(u))[0];
  }

  function attack(u, target, { ability = null, multiplier = 1 } = {}) {
    const arch = ARCHETYPES[u.archetype];
    let raw = u.atk * multiplier;
    if (step > B.fatigueStart) raw *= 1 + (step - B.fatigueStart) * B.fatiguePerAction;
    if (arch.frontLinePenalty && u.row === 0) raw *= 1 - arch.frontLinePenalty;
    let crit = false;
    if (u.traits.includes('colpo_critico') && r.chance(TRAITS.colpo_critico.params.chance)) {
      crit = true;
      raw *= TRAITS.colpo_critico.params.mult;
    }
    raw = Math.max(1, Math.round(raw));
    const shieldBefore = target.shield;
    const damage = dealDamage(u, target, raw);
    emit({ type: 'attack', source: u.id, target: target.id, damage, absorbed: shieldBefore - target.shield, crit, ranged: arch.range === 'distanza', ability });

    // Pelle Spinosa: rimanda parte del danno agli attaccanti in mischia
    if (arch.range === 'mischia' && target.traits.includes('pelle_spinosa')) {
      const back = Math.max(1, Math.round((damage + shieldBefore - target.shield) * TRAITS.pelle_spinosa.params.reflect));
      u.hp = Math.max(0, u.hp - back);
      emit({ type: 'reflect', source: target.id, target: u.id, damage: back });
      checkDeath(u);
    }
    checkDeath(target);
    checkPhase2(target);
  }

  function heal(u, amount) {
    const real = Math.min(amount, u.maxHp - u.hp);
    if (real > 0) {
      u.hp += real;
      emit({ type: 'heal', id: u.id, amount: real });
    }
  }

  function act(u) {
    // Cure a inizio azione
    let regen = u.healPerAction;
    if (u.traits.includes('rigenerazione')) regen += Math.round(u.maxHp * TRAITS.rigenerazione.params.healPct);
    if (regen) heal(u, regen);

    const target = chooseTarget(u);
    if (!target) return;

    if (u.energy >= B.energyMax) {
      // Abilità speciale dell'archetipo
      u.energy = 0;
      const ab = ARCHETYPES[u.archetype].ability;
      emit({ type: 'ability', id: u.id, abilityId: ab.id });
      if (ab.id === 'scudo') {
        const amount = Math.round(u.maxHp * ab.value);
        u.shield += amount;
        emit({ type: 'shield', id: u.id, amount });
        attack(u, target);
      } else if (ab.id === 'doppio_colpo') {
        attack(u, target, { ability: ab.id });
        const second = u.alive ? chooseTarget(u) : null;
        if (second) attack(u, second, { ability: ab.id });
      } else if (ab.id === 'perforante') {
        const behind = target.row === 0 ? opponents(u).find((f) => f.row === 1 && f.col === target.col) : null;
        attack(u, target, { ability: ab.id });
        if (behind && behind.alive) attack(u, behind, { ability: ab.id });
      }
    } else {
      attack(u, target);
      u.energy = Math.min(B.energyMax, u.energy + B.energyOnAttack);
    }
  }

  // ───── Ciclo principale ─────
  aoeQueue.forEach((fn) => fn());

  const bothAlive = () => sideUnits('player').length > 0 && sideUnits('enemy').length > 0;
  while (bothAlive() && step < B.maxActions) {
    // Riempie le barre azione finché qualcuno arriva a 100
    let ready = units.filter((u) => u.alive && u.gauge >= B.gaugeMax);
    while (!ready.length) {
      units.forEach((u) => { if (u.alive) u.gauge += Math.max(1, u.spd); });
      ready = units.filter((u) => u.alive && u.gauge >= B.gaugeMax);
    }
    // Chi ha la barra più piena agisce per primo; a parità la SPD, poi il giocatore, poi la posizione
    ready.sort((a, b) => b.gauge - a.gauge || b.spd - a.spd || (a.side === 'player' ? -1 : 1) - (b.side === 'player' ? -1 : 1) || a.row - b.row || a.col - b.col);
    const u = ready[0];
    u.gauge -= B.gaugeMax;
    step++;
    if (step === B.fatigueStart + 1) emit({ type: 'fatigue' });
    act(u);
  }

  // ───── Esito ─────
  let winner;
  let reason = 'ko';
  const pAlive = sideUnits('player').length;
  const eAlive = sideUnits('enemy').length;
  if (pAlive && !eAlive) winner = 'player';
  else if (!pAlive) winner = 'enemy';
  else {
    reason = 'timeout';
    const hpPct = (side) => {
      const all = units.filter((u) => u.side === side);
      return all.reduce((s, u) => s + u.hp, 0) / all.reduce((s, u) => s + u.maxHp, 0);
    };
    winner = hpPct('player') > hpPct('enemy') ? 'player' : 'enemy';
  }
  emit({ type: 'end', winner, reason });

  return {
    seed,
    winner,
    reason,
    steps: step,
    synergies: { player: synergies.player.map((s) => s.id), enemy: synergies.enemy.map((s) => s.id) },
    initialUnits,
    finalUnits: units.map(snapshot),
    events,
  };
}
