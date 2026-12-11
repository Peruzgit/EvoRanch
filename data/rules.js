// Regole e numeri di bilanciamento della run (vedi DESIGN.md).
// Tutti i valori "tarabili" stanno qui, così il bilanciamento non tocca la logica.

export const RULES = {
  startHearts: 3,
  startCoins: 10,
  energyPerRound: 3,
  totalRounds: 10,
  miniBossRound: 5,
  bossRound: 10,

  maxTeam: 4,
  maxTraits: 2,

  // Livello necessario per raggiungere lo stadio [0, 1, 2]
  stageLevels: [0, 3, 6],
  // Ogni cibo dà +1 livello e +2 affinità al suo elemento
  foodLevelGain: 1,
  foodAffinityGain: 2,

  income: {
    win: 7,
    loss: 5,
    interestPer: 10, // +1 moneta ogni 10 risparmiate...
    interestMax: 2,  // ...fino a un massimo di +2
  },

  shop: {
    slots: 3,
    rerollCost: 2,
    prices: { food: 2, mutation: 4, egg: 4 },
    // Probabilità relative di ogni categoria in uno slot
    weights: { food: 5, mutation: 3, egg: 2 },
    actionEnergyCost: 1,
  },

  fusion: {
    eggStatBonus: 0.10,      // uovo fuso: +10% statistiche
    creatureStatShare: 0.30, // creatura fusa: trasferisce il 30% delle statistiche
  },

  relicRounds: [2, 4, 6, 8],
  relicChoices: 3,

  grid: { cols: 3, rows: 2 }, // per lato; riga 0 = Prima Linea, riga 1 = Seconda Linea

  battle: {
    gaugeMax: 100,      // a 100 la creatura agisce
    maxActions: 70,     // oltre: vince la % di HP residua più alta
    energyMax: 100,
    energyOnAttack: 25,
    energyOnHit: 15,
    // "Furia dell'Arena": dall'azione 35 i danni crescono del 10% per azione, così le battaglie non si trascinano
    fatigueStart: 35,
    fatiguePerAction: 0.1,
  },

  // Squadre nemiche per round (i round boss sono definiti in creatures.js → BOSS_ROUNDS)
  enemyWaves: {
    1: { count: 1, level: 1, statMult: 0.9 },
    2: { count: 2, level: 1, statMult: 0.9 },
    3: { count: 2, level: 2, statMult: 1.0 },
    4: { count: 2, level: 3, statMult: 1.0 },
    6: { count: 3, level: 4, statMult: 1.0 },
    7: { count: 3, level: 5, statMult: 1.05 },
    8: { count: 3, level: 5, statMult: 1.1 },
    9: { count: 3, level: 6, statMult: 1.1 },
  },
};
