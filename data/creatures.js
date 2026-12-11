// Dati delle creature: elementi, archetipi, le 21 forme evolutive, i boss e gli starter.
// Solo dati: nessuna logica di gioco qui dentro.

export const ELEMENTS = {
  fuoco:   { id: 'fuoco',   name: 'Fuoco',   icon: '🔥', color: '#ff6b3d' },
  acqua:   { id: 'acqua',   name: 'Acqua',   icon: '💧', color: '#3d9bff' },
  natura:  { id: 'natura',  name: 'Natura',  icon: '🌿', color: '#4cc764' },
  elettro: { id: 'elettro', name: 'Elettro', icon: '⚡', color: '#ffd23d' },
};
export const ELEMENT_IDS = Object.keys(ELEMENTS);

export const ARCHETYPES = {
  tank: {
    id: 'tank',
    name: 'Tank / Protettore',
    desc: 'Combatte in mischia contro il nemico più vicino. +30% HP.',
    range: 'mischia',
    hpMult: 1.3,
    targeting: 'nearest',
    ability: { id: 'scudo', name: 'Muro Vivente', desc: 'Ottiene uno scudo pari al 25% degli HP massimi.', value: 0.25 },
  },
  assassino: {
    id: 'assassino',
    name: 'Assassino / Flanker',
    desc: 'Scavalca la Prima Linea e colpisce il nemico con meno HP.',
    range: 'mischia',
    ignoresFrontLine: true,
    targeting: 'lowestHp',
    ability: { id: 'doppio_colpo', name: 'Doppio Colpo', desc: 'Attacca due volte di fila.', value: 2 },
  },
  tiratore: {
    id: 'tiratore',
    name: 'Tiratore a distanza',
    desc: 'Attacca da lontano. −30% danno se schierato in Prima Linea.',
    range: 'distanza',
    frontLinePenalty: 0.3,
    targeting: 'nearest',
    ability: { id: 'perforante', name: 'Colpo Perforante', desc: 'Colpisce il bersaglio e la creatura dietro di lui.', value: 1 },
  },
};

// Forme evolutive.
// - Le forme base (stage 0) hanno `stats`: le statistiche di partenza.
// - Le evoluzioni hanno `bonus`: statistiche aggiunte quando la creatura le raggiunge.
// - `evolutions` elenca le forme successive con la loro "ricetta":
//     stage 0 → 1: `element` = elemento dominante richiesto (il primo è il ramo di default)
//     stage 1 → 2: `traits`  = basta possedere UNO di questi tratti
// - `sprite` descrive come disegnare la creatura proceduralmente (step 4).
export const FORMS = {
  // ───────── Linea Chelotto (Tank · granchi) ─────────
  chelotto: {
    id: 'chelotto', name: 'Chelotto', line: 'chelotto', stage: 0, element: 'acqua', archetype: 'tank',
    stats: { hp: 40, atk: 4, spd: 8 },
    desc: 'Un granchietto attaccabrighe: pizzica prima e fa domande dopo.',
    sprite: { shape: 'blob', color: '#7fd1c7', accent: '#4a9c93', extras: [] },
    evolutions: [
      { to: 'magmachela', element: 'fuoco' },
      { to: 'corallarmo', element: 'acqua' },
      { to: 'voltachela', element: 'elettro' },
    ],
  },
  magmachela: {
    id: 'magmachela', name: 'Magmachela', line: 'chelotto', stage: 1, element: 'fuoco', archetype: 'tank',
    bonus: { hp: 12, atk: 3, spd: 1 },
    desc: 'Il carapace di roccia vulcanica cova lava sotto la superficie.',
    sprite: { shape: 'blob', color: '#ff7a45', accent: '#c4421b', extras: ['flame'] },
    evolutions: [{ to: 'vulcarapace', traits: ['colpo_critico', 'pelle_spinosa'] }],
  },
  corallarmo: {
    id: 'corallarmo', name: 'Corallarmo', line: 'chelotto', stage: 1, element: 'acqua', archetype: 'tank',
    bonus: { hp: 22, atk: 1, spd: 0 },
    desc: 'Coltiva coralli sul guscio e li usa come armatura.',
    sprite: { shape: 'blob', color: '#5aa9ff', accent: '#2a63b8', extras: ['shell'] },
    evolutions: [{ to: 'bastiocorallo', traits: ['guscio_duro', 'rigenerazione'] }],
  },
  voltachela: {
    id: 'voltachela', name: 'Voltachela', line: 'chelotto', stage: 1, element: 'elettro', archetype: 'tank',
    bonus: { hp: 10, atk: 2, spd: 4 },
    desc: 'Le bobine sul dorso caricano le chele di elettricità.',
    sprite: { shape: 'blob', color: '#ffe066', accent: '#c9a400', extras: ['spark'] },
    evolutions: [{ to: 'tesladonte', traits: ['scatto_fulmineo', 'colpo_critico'] }],
  },
  vulcarapace: {
    id: 'vulcarapace', name: 'Vulcarapace', line: 'chelotto', stage: 2, element: 'fuoco', archetype: 'tank',
    bonus: { hp: 20, atk: 6, spd: 2 },
    desc: 'Porta un vulcano sulla schiena. Chi lo colpisce si scotta.',
    sprite: { shape: 'blob', color: '#ff5a2a', accent: '#8f2a0c', extras: ['flame', 'horns'] },
    evolutions: [],
  },
  bastiocorallo: {
    id: 'bastiocorallo', name: 'Bastiocorallo', line: 'chelotto', stage: 2, element: 'acqua', archetype: 'tank',
    bonus: { hp: 40, atk: 2, spd: 1 },
    desc: 'Una fortezza vivente degli abissi. Quasi impossibile da abbattere.',
    sprite: { shape: 'blob', color: '#3d8bff', accent: '#1b3f8f', extras: ['shell', 'crown'] },
    evolutions: [],
  },
  tesladonte: {
    id: 'tesladonte', name: 'Tesladonte', line: 'chelotto', stage: 2, element: 'elettro', archetype: 'tank',
    bonus: { hp: 18, atk: 4, spd: 6 },
    desc: 'Tre torri elettriche sul guscio: ogni chelata è un fulmine.',
    sprite: { shape: 'blob', color: '#ffd23d', accent: '#a37c00', extras: ['spark', 'crown'] },
    evolutions: [],
  },

  // ───────── Linea Picchiolo (Tiratore · rapaci) ─────────
  picchiolo: {
    id: 'picchiolo', name: 'Picchiolo', line: 'picchiolo', stage: 0, element: 'natura', archetype: 'tiratore',
    stats: { hp: 26, atk: 6, spd: 10 },
    desc: 'Un rapace in miniatura che spara schegge di legno dal becco.',
    sprite: { shape: 'sprout', color: '#9be27a', accent: '#5a9c3a', extras: ['leaves'] },
    evolutions: [
      { to: 'rovaquila', element: 'natura' },
      { to: 'braciuffo', element: 'fuoco' },
      { to: 'idrairone', element: 'acqua' },
    ],
  },
  rovaquila: {
    id: 'rovaquila', name: 'Rovaquila', line: 'picchiolo', stage: 1, element: 'natura', archetype: 'tiratore',
    bonus: { hp: 12, atk: 2, spd: 1 },
    desc: 'Un\'aquila irta di spine che lancia aghi legnosi.',
    sprite: { shape: 'sprout', color: '#4cc764', accent: '#2a7a3a', extras: ['leaves', 'thorns'] },
    evolutions: [{ to: 'spinagrifo', traits: ['pelle_spinosa', 'guscio_duro'] }],
  },
  braciuffo: {
    id: 'braciuffo', name: 'Braciuffo', line: 'picchiolo', stage: 1, element: 'fuoco', archetype: 'tiratore',
    bonus: { hp: 6, atk: 4, spd: 1 },
    desc: 'Un gufo di brace: i ciuffi sulla testa sono fiamme vive.',
    sprite: { shape: 'sprout', color: '#ff9a4d', accent: '#c4421b', extras: ['petals'] },
    evolutions: [{ to: 'cenerfenice', traits: ['colpo_critico', 'rigenerazione'] }],
  },
  idrairone: {
    id: 'idrairone', name: 'Idrairone', line: 'picchiolo', stage: 1, element: 'acqua', archetype: 'tiratore',
    bonus: { hp: 10, atk: 2, spd: 2 },
    desc: 'Un airone che colpisce con getti d\'acqua ad alta pressione.',
    sprite: { shape: 'sprout', color: '#8fd3ff', accent: '#3d7bb8', extras: ['lotus'] },
    evolutions: [{ to: 'tempestairone', traits: ['rigenerazione', 'guscio_duro'] }],
  },
  spinagrifo: {
    id: 'spinagrifo', name: 'Spinagrifo', line: 'picchiolo', stage: 2, element: 'natura', archetype: 'tiratore',
    bonus: { hp: 24, atk: 4, spd: 1 },
    desc: 'Un grifone di rovi. Le sue spine non perdonano.',
    sprite: { shape: 'sprout', color: '#2fa84f', accent: '#14562a', extras: ['leaves', 'thorns', 'crown'] },
    evolutions: [],
  },
  cenerfenice: {
    id: 'cenerfenice', name: 'Cenerfenice', line: 'picchiolo', stage: 2, element: 'fuoco', archetype: 'tiratore',
    bonus: { hp: 12, atk: 8, spd: 2 },
    desc: 'Rinasce dalle proprie ceneri, ogni volta più furiosa.',
    sprite: { shape: 'sprout', color: '#ff6b3d', accent: '#8f2a0c', extras: ['petals', 'flame'] },
    evolutions: [],
  },
  tempestairone: {
    id: 'tempestairone', name: 'Tempestairone', line: 'picchiolo', stage: 2, element: 'acqua', archetype: 'tiratore',
    bonus: { hp: 20, atk: 5, spd: 2 },
    desc: 'Comanda le maree con un colpo d\'ala.',
    sprite: { shape: 'sprout', color: '#5aa9ff', accent: '#1b3f8f', extras: ['lotus', 'crown'] },
    evolutions: [],
  },

  // ───────── Linea Zannetta (Assassino · volpi e lupi) ─────────
  zannetta: {
    id: 'zannetta', name: 'Zannetta', line: 'zannetta', stage: 0, element: 'elettro', archetype: 'assassino',
    stats: { hp: 22, atk: 7, spd: 14 },
    desc: 'Una volpina elettrica nervosa: morde tutto ciò che si muove.',
    sprite: { shape: 'critter', color: '#f2d06b', accent: '#a3842a', extras: [] },
    evolutions: [
      { to: 'fulmivolpe', element: 'elettro' },
      { to: 'braciazanna', element: 'fuoco' },
      { to: 'muschivolpe', element: 'natura' },
    ],
  },
  fulmivolpe: {
    id: 'fulmivolpe', name: 'Fulmivolpe', line: 'zannetta', stage: 1, element: 'elettro', archetype: 'assassino',
    bonus: { hp: 6, atk: 3, spd: 4 },
    desc: 'Corre così veloce da lasciare una scia di scintille.',
    sprite: { shape: 'critter', color: '#ffd23d', accent: '#a37c00', extras: ['spark'] },
    evolutions: [{ to: 'tuonolupo', traits: ['scatto_fulmineo', 'colpo_critico'] }],
  },
  braciazanna: {
    id: 'braciazanna', name: 'Braciazanna', line: 'zannetta', stage: 1, element: 'fuoco', archetype: 'assassino',
    bonus: { hp: 6, atk: 5, spd: 2 },
    desc: 'Coda di fuoco e un caratteraccio.',
    sprite: { shape: 'critter', color: '#ff7a45', accent: '#8f2a0c', extras: ['flame'] },
    evolutions: [{ to: 'vulcanzanna', traits: ['colpo_critico', 'pelle_spinosa'] }],
  },
  muschivolpe: {
    id: 'muschivolpe', name: 'Muschivolpe', line: 'zannetta', stage: 1, element: 'natura', archetype: 'assassino',
    bonus: { hp: 12, atk: 3, spd: 2 },
    desc: 'Si mimetizza nel sottobosco e colpisce alle spalle.',
    sprite: { shape: 'critter', color: '#7ccf6a', accent: '#3a7a2a', extras: ['leaves'] },
    evolutions: [{ to: 'sylvolupo', traits: ['rigenerazione', 'scatto_fulmineo'] }],
  },
  tuonolupo: {
    id: 'tuonolupo', name: 'Tuonolupo', line: 'zannetta', stage: 2, element: 'elettro', archetype: 'assassino',
    bonus: { hp: 12, atk: 6, spd: 6 },
    desc: 'Un lupo della tempesta: lo vedi solo dopo il tuono.',
    sprite: { shape: 'critter', color: '#ffe066', accent: '#7a5c00', extras: ['spark', 'horns'] },
    evolutions: [],
  },
  vulcanzanna: {
    id: 'vulcanzanna', name: 'Vulcanzanna', line: 'zannetta', stage: 2, element: 'fuoco', archetype: 'assassino',
    bonus: { hp: 12, atk: 9, spd: 3 },
    desc: 'Un lupo di roccia fusa dagli occhi ardenti.',
    sprite: { shape: 'critter', color: '#e04a1f', accent: '#5c1a06', extras: ['flame', 'horns'] },
    evolutions: [],
  },
  sylvolupo: {
    id: 'sylvolupo', name: 'Sylvolupo', line: 'zannetta', stage: 2, element: 'natura', archetype: 'assassino',
    bonus: { hp: 22, atk: 5, spd: 4 },
    desc: 'Il guardiano feroce della foresta, con corna di rami.',
    sprite: { shape: 'critter', color: '#4cc764', accent: '#1f5c2a', extras: ['leaves', 'crown'] },
    evolutions: [],
  },
};

export const BASE_FORM_IDS = Object.values(FORMS).filter((f) => f.stage === 0).map((f) => f.id);

// Boss: non fanno parte delle linee evolutive né dell'EvoDex.
export const BOSSES = {
  colosso_fango: {
    id: 'colosso_fango', name: 'Colosso di Fango', element: 'natura', archetype: 'tank', boss: true,
    stats: { hp: 230, atk: 11, spd: 7 },
    traits: ['guscio_duro'],
    desc: 'Un golem di fango e radici risvegliato dal torneo.',
    sprite: { shape: 'blob', color: '#8a6a45', accent: '#4f3a22', extras: ['leaves', 'horns'], scale: 1.6 },
  },
  leviatano: {
    id: 'leviatano', name: 'Leviatano Primordiale', element: 'acqua', archetype: 'tank', boss: true,
    stats: { hp: 340, atk: 14, spd: 10 },
    traits: ['rigenerazione', 'colpo_critico'],
    // Seconda fase: a metà HP si cura e cambia elemento
    phase2: { atHpPct: 0.5, healPct: 0.3, element: 'fuoco', atkBonus: 6 },
    desc: 'Un serpente marino colossale. Nessuno lo ha mai visto due volte.',
    sprite: { shape: 'blob', color: '#2a4fb8', accent: '#0f1f5c', extras: ['fins', 'crown'], scale: 1.8 },
  },
};

// Quale boss appare in quale round, e con quanti gregari (forme di stadio 1 casuali)
export const BOSS_ROUNDS = {
  5: { boss: 'colosso_fango', minions: 1, minionLevel: 3 },
  10: { boss: 'leviatano', minions: 2, minionLevel: 5 },
};

// Starter sbloccabili con la meta-progressione
export const STARTERS = [
  { form: 'chelotto', unlock: null, unlockDesc: 'Disponibile da subito' },
  { form: 'picchiolo', unlock: { type: 'reachRound', value: 5 }, unlockDesc: 'Raggiungi il round 5' },
  { form: 'zannetta', unlock: { type: 'winRun' }, unlockDesc: 'Vinci una run' },
];
