// Reliquie roguelite: si scelgono dopo una vittoria nei round indicati in rules.js (relicRounds).
// `effect` è letto dalla simulazione; `instant` = si applica una volta sola al momento della scelta.

export const RELICS = {
  incubatrice_rapida: {
    id: 'incubatrice_rapida', name: 'Incubatrice Rapida', icon: '🪺',
    effect: { eggEnergyCost: 0 },
    desc: 'Schiudere o fondere uova non costa Energia.',
  },
  forno_alchemico: {
    id: 'forno_alchemico', name: 'Forno Alchemico', icon: '⚗️',
    effect: { foodStatMult: 1.5 },
    desc: 'I cibi danno il 50% di statistiche in più.',
  },
  amuleto_sintesi: {
    id: 'amuleto_sintesi', name: 'Amuleto della Sintesi', icon: '🧿',
    effect: { fusionAllTraits: true },
    desc: 'Fondendo una creatura, ne trasferisci entrambi i tratti.',
  },
  salvadanaio: {
    id: 'salvadanaio', name: 'Salvadanaio', icon: '🐷',
    effect: { incomeBonus: 2 },
    desc: '+2 monete alla fine di ogni round.',
  },
  lente_genetica: {
    id: 'lente_genetica', name: 'Lente Genetica', icon: '🔍',
    effect: { extraShopSlots: 1 },
    desc: 'Lo shop mostra 4 opzioni invece di 3.',
  },
  cuore_riserva: {
    id: 'cuore_riserva', name: 'Cuore di Riserva', icon: '❤️',
    effect: { hearts: 1 },
    instant: true,
    desc: 'Ottieni subito +1 Cuore.',
  },
};
