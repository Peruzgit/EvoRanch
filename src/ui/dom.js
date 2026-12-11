// Piccole utilità per costruire l'HTML.

// Converte i caratteri speciali, così un testo non può "rompere" l'HTML.
// Va usata su tutto ciò che viene dall'utente (es. il seed digitato).
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Template "html`...`": unisce le stringhe e appiattisce gli array (utile con .map()).
export const html = (strings, ...values) =>
  strings.reduce((acc, s, i) => {
    const v = values[i];
    return acc + s + (Array.isArray(v) ? v.join('') : v ?? '');
  }, '');

// Attributo per i tooltip (vedi tooltip.js)
export const tip = (text) => `data-tip="${esc(text)}"`;
