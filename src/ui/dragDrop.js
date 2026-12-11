// Trascinamento delle tessere della dispensa (HTML) sopra il pascolo (canvas).
// Funziona con mouse e dito grazie ai pointer events.
//   - Un tocco senza movimento resta un normale clic (seleziona la tessera).
//   - Un trascinamento crea una "copia fantasma" che segue il puntatore; al rilascio chiama onDrop.

export function initItemDrag(root, { onDrop, onMove }) {
  let start = null;  // { x, y, index, el }
  let ghost = null;
  let suppressClick = false;

  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-drag-index]');
    if (!el || e.button > 0 || e.target.closest('button')) return;
    start = { x: e.clientX, y: e.clientY, index: Number(el.dataset.dragIndex), el };
  });

  window.addEventListener('pointermove', (e) => {
    if (!start) return;
    if (!ghost) {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return;
      ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.innerHTML = start.el.querySelector('.tile-visual')?.innerHTML ?? '';
      document.body.append(ghost);
      start.el.classList.add('dragging');
    }
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
    onMove?.({ clientX: e.clientX, clientY: e.clientY, index: start.index });
  });

  const end = (e, cancelled) => {
    if (!start) return;
    if (ghost) {
      ghost.remove();
      ghost = null;
      start.el.classList.remove('dragging');
      suppressClick = true; // il rilascio genera anche un "click": va ignorato
      setTimeout(() => { suppressClick = false; }, 0);
      onMove?.(null);
      if (!cancelled) onDrop?.({ clientX: e.clientX, clientY: e.clientY, index: start.index });
    }
    start = null;
  };
  window.addEventListener('pointerup', (e) => end(e, false));
  window.addEventListener('pointercancel', (e) => end(e, true));

  // blocca il click che segue un trascinamento (fase di "capture", prima degli altri gestori)
  root.addEventListener('click', (e) => {
    if (suppressClick) {
      e.stopPropagation();
      e.preventDefault();
      suppressClick = false;
    }
  }, true);
}
