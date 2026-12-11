# EvoRanch — Documento di Design

Creature Collector + Allevamento + Auto-Battler Roguelite. Sito 100% statico (GitHub Pages / itch.io).

## 1. Risorse
| Risorsa | Regola |
|---|---|
| Cuori | 3 a inizio run. Sconfitta = −1. A 0 → Game Over |
| Monete | 10 a inizio run. Fine round: +7 vittoria / +5 sconfitta, +1 ogni 10 monete risparmiate (max +2) |
| Energia | 3 per round, non si accumula. Ogni acquisto applicato costa 1 Energia + prezzo in monete |

## 2. Shop
- 3 slot casuali, reroll 2 monete, si rinnova gratis ogni round.
- Prezzi: Cibo 2, Mutazione 4, Uovo 4.
- Fondere una creatura in un'altra non costa monete, solo 1 Energia.
- Un oggetto si applica subito: compri → scegli la creatura bersaglio.

## 3. Creature
- Statistiche: HP, ATK, SPD + affinità (Fuoco, Acqua, Natura, Elettro).
- Livello = numero di cibi ricevuti. Lv 3 → Stadio 1, Lv 6 → Stadio 2.
- Elemento = affinità più alta (con zero affinità: elemento della forma base).

### Cibi (+1 livello, +2 affinità)
| Cibo | Effetto |
|---|---|
| Bacca Magma (Fuoco) | +3 ATK |
| Alga Abissale (Acqua) | +12 HP |
| Muschio Antico (Natura) | +8 HP, +1 ATK |
| Quarzo Volt (Elettro) | +2 SPD |

### Mutazioni (max 2, oltre si sostituisce)
| Tratto | Tipo | Effetto |
|---|---|---|
| Pelle Spinosa | Difesa | Riflette il 20% del danno da mischia |
| Guscio Duro | Difesa | −3 a ogni danno subito |
| Rigenerazione | Difesa | +5% HP max a ogni sua azione |
| Colpo Critico | Attacco | 25% di danno ×2 |
| Scatto Fulmineo | Attacco | +3 SPD, agisce per prima al primo turno |

### Uova
- Schiudi: nuova creatura Lv 1 (se squadra < 4).
- Fondi uovo in creatura: +1 livello e +10% statistiche.
- Fondi creatura in creatura: trasferisce 1 tratto a scelta + 30% delle statistiche.

## 4. Linee evolutive (3 × 7 = 21 forme)
Stadio 1: dipende dall'elemento dominante. Stadio 2: Lv 6 + uno dei due tratti richiesti
(senza tratto resta allo Stadio 1). Se l'elemento dominante non è un ramo, si usa il primo ramo.

| Base (archetipo) | Stadio 1 | Stadio 2 (tratti richiesti) |
|---|---|---|
| Chelotto (Tank) | Fuoco → Magmachela | Vulcarapace (Colpo Critico / Pelle Spinosa) |
| | Acqua → Corallarmo | Bastiocorallo (Guscio Duro / Rigenerazione) |
| | Elettro → Voltachela | Tesladonte (Scatto Fulmineo / Colpo Critico) |
| Picchiolo (Tiratore) | Natura → Rovaquila | Spinagrifo (Pelle Spinosa / Guscio Duro) |
| | Fuoco → Braciuffo | Cenerfenice (Colpo Critico / Rigenerazione) |
| | Acqua → Idrairone | Tempestairone (Rigenerazione / Guscio Duro) |
| Zannetta (Assassino) | Elettro → Fulmivolpe | Tuonolupo (Scatto Fulmineo / Colpo Critico) |
| | Fuoco → Braciazanna | Vulcanzanna (Colpo Critico / Pelle Spinosa) |
| | Natura → Muschivolpe | Sylvolupo (Rigenerazione / Scatto Fulmineo) |

## 5. Arena
- Griglia per lato: 3 colonne × 2 righe (Prima / Seconda Linea), max 4 creature.
- Barra azione: ogni tick +SPD, a 100 la creatura agisce (deterministico).
- La mischia colpisce solo la Prima Linea nemica (salvo sia vuota).
- Archetipi:
  - Tank: mischia sul più vicino, +30% HP base.
  - Assassino: ignora la Prima Linea, colpisce il nemico con meno HP.
  - Tiratore: a distanza, −30% danno se in Prima Linea.
- Barra energia (si carica attaccando/subendo) → abilità: Tank scudo, Assassino doppio colpo, Tiratore colpo perforante.
- Movimento = sola animazione (scatto e ritorno).
- Furia dell'Arena: dall'azione 35 i danni crescono del 10% per azione.
- Limite 70 azioni: vince la % HP residua più alta.
- Tutta la casualità usa un RNG con seed.

### Sinergie
| Condizione | Bonus |
|---|---|
| 2 Fuoco | +20% ATK squadra |
| 2 Acqua | Scudo 15% HP |
| 2 Natura | +3 HP a ogni azione |
| 2 Elettro | +20% SPD |
| Fuoco + Elettro | 10 danni ad area ai nemici |
| Acqua + Natura | +10% HP max |

## 6. Nemici
- Si avanza di round anche perdendo; solo il boss finale, se perso, va riaffrontato (finché restano cuori).
- Generati con seed dalle 21 forme; numero, livello e stadio scalano col round.
- Round 5 Mini-Boss: Colosso di Fango + 1 gregario.
- Round 10 Boss: Leviatano Primordiale, 2 fasi (a metà HP si cura e cambia elemento).

## 7. Reliquie (vittoria nei round 2, 4, 6, 8 → scegli 1 fra 3)
| Reliquia | Effetto |
|---|---|
| Incubatrice Rapida | Uova senza costo energia |
| Forno Alchemico | Cibi +50% statistiche |
| Amuleto della Sintesi | Fusione trasferisce entrambi i tratti |
| Salvadanaio | +2 monete a round |
| Lente Genetica | Shop a 4 slot |
| Cuore di Riserva | +1 Cuore subito |

## 8. Meta-progressione
- Starter: Chelotto. Picchiolo: raggiungi il round 5. Zannetta: vinci una run.
- Le uova nello shop sono di tutte le linee; gli sblocchi decidono solo lo starter.
- EvoDex: registra ogni forma vista con la sua ricetta.
- Salvataggio in localStorage con checksum SHA-256 + Esporta/Importa JSON.
