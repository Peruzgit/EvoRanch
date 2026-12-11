// Generatore di numeri casuali con seed (algoritmo mulberry32).
// Stesso seed → stessa sequenza di numeri → stessa partita. Math.random() NON va mai usato nella simulazione.
//
// Lo stato è un semplice oggetto { s: numero }: si salva in JSON così com'è.

export function createRngState(seed) {
  return { s: seed >>> 0 };
}

// Trasforma una stringa (es. "partita-di-prova") in un seed numerico (hash FNV-1a).
export function seedFromString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Restituisce un set di funzioni che leggono e AVANZANO lo stato passato.
export function rng(state) {
  const next = () => {
    state.s = (state.s + 0x6d2b79f5) >>> 0;
    let t = state.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // numero in [0, 1)
  };

  return {
    next,
    // intero tra min e max inclusi
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    // true con probabilità p (0..1)
    chance: (p) => next() < p,
    // elemento casuale di un array
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    // chiave casuale di un oggetto { chiave: peso }
    weighted: (weights) => {
      const entries = Object.entries(weights);
      const total = entries.reduce((sum, [, w]) => sum + w, 0);
      let roll = next() * total;
      for (const [key, w] of entries) {
        roll -= w;
        if (roll < 0) return key;
      }
      return entries[entries.length - 1][0];
    },
    // copia mescolata di un array (Fisher-Yates)
    shuffle: (arr) => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
}
