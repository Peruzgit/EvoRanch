// Tooltip: qualsiasi elemento con l'attributo data-tip="..." mostra un fumetto.
// - Desktop: al passaggio del mouse o con il focus da tastiera.
// - Touch: con un tap (solo su elementi che non sono pulsanti, per non bloccare le azioni).

let tipEl = null;

function show(target) {
  tipEl.textContent = target.dataset.tip;
  tipEl.hidden = false;
  const r = target.getBoundingClientRect();
  const t = tipEl.getBoundingClientRect();
  const margin = 8;
  let left = r.left + r.width / 2 - t.width / 2;
  left = Math.max(margin, Math.min(left, window.innerWidth - t.width - margin));
  let top = r.top - t.height - margin;
  if (top < margin) top = r.bottom + margin; // non c'è spazio sopra: va sotto
  tipEl.style.left = `${left}px`;
  tipEl.style.top = `${top}px`;
}

export function hideTooltip() {
  if (tipEl) tipEl.hidden = true;
}

export function initTooltips() {
  tipEl = document.createElement('div');
  tipEl.className = 'tooltip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.hidden = true;
  document.body.append(tipEl);

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const t = e.target.closest('[data-tip]');
    if (t) show(t); else hideTooltip();
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    const t = e.target.closest('[data-tip]');
    if (t && !t.closest('[data-action]')) show(t); else hideTooltip();
  });
  document.addEventListener('focusin', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t) show(t);
  });
  document.addEventListener('focusout', hideTooltip);
  window.addEventListener('scroll', hideTooltip, { passive: true });
}
