// Controller dell'interfaccia: tiene lo stato della UI, gestisce i clic e ridisegna la schermata.
//
// Schema:  clic su un elemento con data-action="xyz"  →  actions.xyz(dataset)  →  render()
// La logica di gioco vera sta in src/sim/: qui si chiamano solo le sue funzioni.

import { STARTERS } from '../../data/creatures.js';
import { RULES } from '../../data/rules.js';
import { seedFromString } from '../sim/rng.js';
import {
  createRun, buyItem, rerollShop, fuseCreatures, goToArena, backToRanch, moveCreature, startBattle, continueRun,
  chooseRelic, findCreature,
} from '../sim/run.js';
import { W, H, themeForRound } from '../render/scene.js';
import { FormationView } from '../render/formationView.js';
import { BattlePlayer } from '../render/battlePlayer.js';
import { eventText } from './battleLog.js';
import { arenaScreen, unitInfoHtml } from './screens/arena.js';
import { initTooltips, hideTooltip } from './tooltip.js';
import { modalHtml } from './modals.js';
import { titleScreen } from './screens/title.js';
import { ranchScreen } from './screens/ranch.js';
import { resultScreen } from './screens/result.js';
import { relicScreen } from './screens/relic.js';
import { endScreen } from './screens/end.js';

const state = {
  screen: 'title', // 'title' | 'game'
  run: null,
  pending: null,   // azione a metà: { type: 'slot'|'egg-fuse', index } | { type: 'fuse', sourceUid }
  modal: null,
  arena: null,     // { mode: 'formation'|'battle', view, message, log, ended }
  speed: 1,        // velocità della battaglia (resta tra un round e l'altro)
};

let root;

// Il canvas dell'Arena è UNO solo e sopravvive ai render: dopo ogni render viene
// re-inserito nel segnaposto #arena-mount, così l'animazione non si interrompe.
const arenaCanvas = document.createElement('canvas');
arenaCanvas.width = W;
arenaCanvas.height = H;
arenaCanvas.className = 'arena-canvas';

function closeArena() {
  state.arena?.view.destroy();
  state.arena = null;
}

function openFormation() {
  closeArena();
  const run = state.run;
  const view = new FormationView(arenaCanvas, {
    run,
    theme: themeForRound(run.round),
    onMove: (uid, row, col) => {
      const res = moveCreature(run, uid, row, col);
      if (!res.ok) toast(res.error, 'error');
    },
    onHover: (unit) => {
      const box = document.getElementById('unit-info');
      if (box) box.innerHTML = unitInfoHtml(unit);
    },
  });
  state.arena = { mode: 'formation', view };
  view.start();
}

function openBattle() {
  closeArena();
  const run = state.run;
  const arena = { mode: 'battle', view: null, message: '', log: [], ended: false };
  arena.view = new BattlePlayer(arenaCanvas, run.lastBattle.result, {
    theme: themeForRound(run.lastBattle.round),
    formatEvent: eventText,
    onMessage: (text) => {
      arena.message = text;
      arena.log.push(text);
      const box = document.getElementById('battle-msg');
      if (box) box.innerHTML = text;
      const log = document.getElementById('battle-log');
      if (log) {
        log.insertAdjacentHTML('beforeend', `<li>${text}</li>`);
        log.scrollTop = log.scrollHeight;
      }
    },
    onEnd: () => {
      arena.ended = true;
      render();
    },
  });
  arena.view.setSpeed(state.speed);
  state.arena = arena;
  arena.view.start();
}

// ───────── Messaggi a comparsa ─────────

function toast(text, kind = 'info') {
  let box = document.querySelector('.toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    box.setAttribute('aria-live', 'polite');
    document.body.append(box);
  }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = text;
  box.append(el);
  setTimeout(() => el.remove(), 2800);
}

// Gestisce il risultato di un'azione della simulazione
function handle(res, { onSuccess } = {}) {
  if (!res.ok) {
    toast(res.error, 'error');
    return;
  }
  state.pending = null;
  if (res.hatched) toast('🐣 È nata una nuova creatura!', 'success');
  if (res.evolutions?.length) state.modal = { type: 'evolution', evolutions: res.evolutions };
  onSuccess?.();
}

// ───────── Meta-progressione (provvisoria: verrà salvata allo step 6) ─────────

const isStarterUnlocked = (starter) => starter.unlock === null;
const isKnown = (formId) => state.run?.discovered.includes(formId);

// ───────── Azioni ─────────

const actions = {
  noop() {},

  'new-run'({ starter }) {
    const typed = document.getElementById('seed-input')?.value.trim();
    // Math.random() è ammesso qui (UI), non nella simulazione: serve solo a scegliere il seed
    const seed = typed ? seedFromString(typed) : Math.floor(Math.random() * 0x7fffffff);
    state.run = createRun({ seed, starter: STARTERS.find((s) => s.form === starter)?.form });
    state.run.seedLabel = typed || String(seed);
    state.screen = 'game';
    state.pending = null;
    state.modal = null;
  },

  cancel() {
    state.pending = null;
    state.modal = null;
  },

  slot({ index }) {
    const i = Number(index);
    const same = state.pending?.index === i;
    state.pending = same ? null : { type: 'slot', index: i };
  },

  'egg-hatch'({ index }) {
    handle(buyItem(state.run, Number(index), { mode: 'hatch' }));
  },

  'egg-fuse'({ index }) {
    state.pending = { type: 'egg-fuse', index: Number(index) };
  },

  creature({ uid }) {
    const p = state.pending;
    if (!p) return;
    const run = state.run;

    if (p.type === 'fuse') {
      if (uid === p.sourceUid) { state.pending = null; return; }
      state.modal = { type: 'confirm-fuse', sourceUid: p.sourceUid, targetUid: uid };
      return;
    }
    if (p.type === 'egg-fuse') {
      handle(buyItem(run, p.index, { mode: 'fuse', targetUid: uid }));
      return;
    }
    const slot = run.shop[p.index];
    if (slot.category === 'egg') return; // prima bisogna scegliere Schiudi/Fondi
    if (slot.category === 'mutation') {
      const c = findCreature(run, uid);
      if (c.traits.length >= RULES.maxTraits && !c.traits.includes(slot.id)) {
        state.modal = { type: 'replace-trait', index: p.index, uid };
        return;
      }
    }
    handle(buyItem(run, p.index, { targetUid: uid }));
  },

  'replace-trait'({ index, uid, replace }) {
    state.modal = null;
    handle(buyItem(state.run, Number(index), { targetUid: uid, replaceTraitId: replace }));
  },

  'start-fuse'({ uid }) {
    state.pending = { type: 'fuse', sourceUid: uid };
  },

  'confirm-fuse'({ source, target, trait }) {
    state.modal = null;
    handle(fuseCreatures(state.run, source, target, trait ?? null), {
      onSuccess: () => toast('🧬 Fusione completata', 'success'),
    });
  },

  reroll() {
    state.pending = null;
    handle(rerollShop(state.run));
  },

  fight() {
    state.pending = null;
    const res = goToArena(state.run);
    if (!res.ok) return toast(res.error, 'error');
    openFormation();
    window.scrollTo({ top: 0 });
  },

  'back-ranch'() {
    closeArena();
    handle(backToRanch(state.run));
  },

  'start-battle'() {
    const res = startBattle(state.run);
    if (!res.ok) return toast(res.error, 'error');
    openBattle();
  },

  speed({ value }) {
    state.speed = Number(value);
    state.arena?.view.setSpeed(state.speed);
  },

  skip() {
    state.arena?.view.skip();
  },

  continue() {
    closeArena();
    handle(continueRun(state.run));
    window.scrollTo({ top: 0 });
  },

  relic({ id }) {
    handle(chooseRelic(state.run, id), { onSuccess: () => toast('Reliquia ottenuta!', 'success') });
  },

  'to-title'() {
    closeArena();
    state.screen = 'title';
    state.run = null;
  },
};

// ───────── Rendering ─────────

function screenHtml() {
  if (state.screen === 'title') return titleScreen({ isUnlocked: isStarterUnlocked });
  const run = state.run;
  switch (run.phase) {
    case 'ranch': return ranchScreen({ run, pending: state.pending, known: isKnown });
    case 'formation':
      if (state.arena?.mode !== 'formation') openFormation();
      return arenaScreen({ run, arena: state.arena, speed: state.speed });
    case 'result':
      if (state.arena?.mode === 'battle') return arenaScreen({ run, arena: state.arena, speed: state.speed });
      return resultScreen({ run });
    case 'relic': return relicScreen({ run });
    case 'victory':
    case 'gameover': return endScreen({ run });
    default: return `<p class="notice">Fase sconosciuta: ${run.phase}</p>`;
  }
}

function render() {
  hideTooltip();
  root.innerHTML = screenHtml() + modalHtml(state.modal, state.run);
  // Re-inserisce il canvas dell'Arena (se la schermata lo prevede)
  root.querySelector('#arena-mount')?.append(arenaCanvas);
  const log = root.querySelector('#battle-log');
  if (log) log.scrollTop = log.scrollHeight;
}

// ───────── Avvio ─────────

export function startApp(element) {
  root = element;
  initTooltips();

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled || !root.contains(el)) return;
    const fn = actions[el.dataset.action];
    if (!fn) return;
    if (el.dataset.action === 'noop') return; // clic dentro una finestra modale
    fn({ ...el.dataset });
    render();
  });

  // Tastiera: Invio/Spazio attivano gli elementi "pulsante" che non sono <button>; Esc annulla
  root.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-action][role="button"]')) {
      e.preventDefault();
      e.target.click();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (state.pending || state.modal)) {
      actions.cancel();
      render();
    }
  });

  render();
}
