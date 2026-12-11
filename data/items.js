// Oggetti dello shop: cibi elementali, mutazioni (tratti passivi) e uova.
// I prezzi stanno in rules.js; gli effetti vengono interpretati dalla simulazione (step 3).

export const ITEM_CATEGORIES = {
  food: { id: 'food', name: 'Cibo Elementale', desc: '+1 livello, +2 affinità elementale e statistiche.' },
  mutation: { id: 'mutation', name: 'Mutazione', desc: 'Aggiunge un tratto passivo (max 2 per creatura).' },
  egg: { id: 'egg', name: 'Uovo', desc: 'Schiudilo per una nuova creatura, oppure fondilo in una esistente.' },
};

export const FOODS = {
  bacca_magma: {
    id: 'bacca_magma', name: 'Bacca Magma', element: 'fuoco', icon: '🍒',
    stats: { atk: 3 },
    desc: 'Una bacca che scotta la lingua. +3 ATK.',
  },
  alga_abissale: {
    id: 'alga_abissale', name: 'Alga Abissale', element: 'acqua', icon: '🌊',
    stats: { hp: 12 },
    desc: 'Raccolta nelle fosse più profonde. +12 HP.',
  },
  muschio_antico: {
    id: 'muschio_antico', name: 'Muschio Antico', element: 'natura', icon: '🍄',
    stats: { hp: 8, atk: 1 },
    desc: 'Cresce solo sulle rovine millenarie. +8 HP, +1 ATK.',
  },
  quarzo_volt: {
    id: 'quarzo_volt', name: 'Quarzo Volt', element: 'elettro', icon: '💎',
    stats: { spd: 2 },
    desc: 'Un cristallo che ronza di energia. +2 SPD.',
  },
};

export const TRAITS = {
  pelle_spinosa: {
    id: 'pelle_spinosa', name: 'Pelle Spinosa', type: 'difesa', icon: '🌵',
    params: { reflect: 0.2 },
    desc: 'Rimanda indietro il 20% del danno subito in mischia.',
  },
  guscio_duro: {
    id: 'guscio_duro', name: 'Guscio Duro', type: 'difesa', icon: '🐚',
    params: { flatReduction: 3 },
    desc: 'Riduce di 3 ogni danno subito.',
  },
  rigenerazione: {
    id: 'rigenerazione', name: 'Rigenerazione', type: 'difesa', icon: '💚',
    params: { healPct: 0.05 },
    desc: 'Recupera il 5% degli HP massimi a ogni sua azione.',
  },
  colpo_critico: {
    id: 'colpo_critico', name: 'Colpo Critico', type: 'attacco', icon: '🎯',
    params: { chance: 0.25, mult: 2 },
    desc: '25% di probabilità di infliggere danno doppio.',
  },
  scatto_fulmineo: {
    id: 'scatto_fulmineo', name: 'Scatto Fulmineo', type: 'attacco', icon: '💨',
    params: { spd: 3, firstStrike: true },
    desc: '+3 SPD e agisce per prima al primo turno.',
  },
};

export const EGG = {
  id: 'uovo', name: 'Uovo', icon: '🥚',
  desc: 'Contiene una creatura base. Schiudilo o fondilo in una creatura esistente.',
};
