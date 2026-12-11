// Sinergie elementali: si attivano a inizio battaglia in base agli elementi della squadra schierata.
// `requires` = numero minimo di creature per elemento.

export const SYNERGIES = [
  {
    id: 'furia_ardente', name: 'Furia Ardente', requires: { fuoco: 2 },
    effect: { type: 'atkMult', value: 0.2 },
    desc: '2 Fuoco: +20% ATK a tutta la squadra.',
  },
  {
    id: 'marea_protettiva', name: 'Marea Protettiva', requires: { acqua: 2 },
    effect: { type: 'shieldPct', value: 0.15 },
    desc: '2 Acqua: scudo iniziale pari al 15% degli HP.',
  },
  {
    id: 'linfa_vitale', name: 'Linfa Vitale', requires: { natura: 2 },
    effect: { type: 'healPerAction', value: 3 },
    desc: '2 Natura: +3 HP a ogni azione.',
  },
  {
    id: 'sovraccarico', name: 'Sovraccarico', requires: { elettro: 2 },
    effect: { type: 'spdMult', value: 0.2 },
    desc: '2 Elettro: +20% SPD.',
  },
  {
    id: 'tempesta_plasma', name: 'Tempesta di Plasma', requires: { fuoco: 1, elettro: 1 },
    effect: { type: 'openingAoe', value: 10 },
    desc: 'Fuoco + Elettro: 10 danni a tutti i nemici a inizio battaglia.',
  },
  {
    id: 'ecosistema', name: 'Ecosistema', requires: { acqua: 1, natura: 1 },
    effect: { type: 'hpMult', value: 0.1 },
    desc: 'Acqua + Natura: +10% HP massimi.',
  },
];
