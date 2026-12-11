// Controller dell'interfaccia: tiene lo stato della UI, gestisce i clic e ridisegna la schermata.
//
// Schema:  clic su un elemento con data-action="xyz"  →  actions.xyz(dataset)  →  render()
// La logica di gioco vera sta in src/sim/: qui si chiamano solo le sue funzioni.

import { STARTERS, FORMS } from '../../data/creatures.js';
import { FOODS, TRAITS } from '../../data/items.js';
import { RULES } from '../../data/rules.js';
import { seedFromString } from '../sim/rng.js';
import {
  createRun, buyItem, rerollShop, fuseCreatures, goToArena, backToRanch, moveCreature, startBattle, continueRun,
  chooseRelic, findCreature,
} from '../sim/run.js';
import { W, H, themeForRound } from '../render/scene.js';
import { FormationView } from '../render/formationView.js';
import { BattlePlayer } from '../render/battlePlayer.js';
import { RanchScene, RW, RH } from '../render/ranchScene.js';
import { initItemDrag } from './dragDrop.js';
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
  selectedUid: null, // creatura selezionata nel Ranch
};

let root;

// Il canvas dell'Arena è UNO solo e sopravvive ai render: dopo ogni render viene
// re-inserito nel segnaposto #arena-mount, così l'animazione non si interrompe.
const arenaCanvas = document.createElement('canvas');
arenaCanvas.width = W;
arenaCanvas.height = H;
arenaCanvas.className = 'arena-canvas';

// Anche il pascolo ha il suo canvas persistente, con la scena animata
const ranchCanvas = document.createElement('canvas');
ranchCanvas.width = RW;
ranchCanvas.height = RH;
ranchCanvas.className = 'ranch-canvas';
let ranchScene = null;

function getRanchScene() {
  if (!ranchScene) {
    ranchScene = new RanchScene(ranchCanvas, {
      // tocco nel pascolo: su una creatura oppure sul prato (per schiudere un uovo selezionato)
      onTap: (uid, point) => {
        if (uid) actions.creature({ uid });
        else if (state.pending?.type === 'slot' && state.run.shop[state.pending.index].category === 'egg') {
          applyItem(state.pending.index, null, point);
        } else return;
        render();
      },
    });
  }
  return ranchScene;
}

function resetRanchScene() {
  ranchScene?.stop();
  ranchScene = null;
}

const selectedUid = () => {
  const team = state.run?.team ?? [];
  return team.some((c) => c.uid === state.selectedUid) ? state.selectedUid : team[0]?.uid ?? null;
};

// Dopo un'azione riuscita nel Ranch: aggiorna la selezione e fa reagire il pascolo
function react(res, uid, effect) {
  if (!res.ok) {
    toast(res.error, 'error');
    return false;
  }
  state.pending = null;
  state.modal = null;
  if (uid) state.selectedUid = uid;
  const scene = getRanchScene();
  scene.sync(state.run.team, { selectedUid: selectedUid() });
  effect?.(scene);
  const evos = res.evolutions ?? [];
  if (evos.length && uid) scene.evolve(uid, evos[0].from, evos.at(-1).to);
  return true;
}

// Usa l'oggetto dello slot `index` sulla creatura `uid` (o sul prato se uid è null, solo per le uova)
function applyItem(index, uid, point = null) {
  const run = state.run;
  const slot = run.shop[index];
  if (!slot || slot.sold) return;

  if (slot.category === 'egg') {
    if (uid) {
      const res = buyItem(run, index, { mode: 'fuse', targetUid: uid });
      react(res, uid, (scene) => scene.feed(uid, FORMS[slot.id].element, '🧬 +1 Lv'));
    } else {
      const res = buyItem(run, index, { mode: 'hatch' });
      if (res.ok) {
        getRanchScene().hatch(res.hatched.uid, res.hatched.formId, point);
        react(res, res.hatched.uid);
      } else toast(res.error, 'error');
    }
    return;
  }

  if (!uid) return; // cibi e mutazioni vanno lasciati su una creatura
  if (slot.category === 'mutation') {
    const c = findCreature(run, uid);
    if (c.traits.length >= RULES.maxTraits && !c.traits.includes(slot.id)) {
      state.pending = { type: 'slot', index };
      state.modal = { type: 'replace-trait', index, uid };
      return;
    }
    react(buyItem(run, index, { targetUid: uid }), uid, (scene) => scene.mutate(uid, TRAITS[slot.id].icon));
    return;
  }
  react(buyItem(run, index, { targetUid: uid }), uid, (scene) => scene.feed(uid, FOODS[slot.id].element));
}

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
    state.selectedUid = null;
    resetRanchScene();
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
    applyItem(Number(index), null);
  },

  'egg-fuse'({ index }) {
    state.pending = { type: 'egg-fuse', index: Number(index) };
  },

  // Tocco su una creatura (nel pascolo o nella fila dei ritratti)
  creature({ uid }) {
    const p = state.pending;
    if (!p) {
      state.selectedUid = uid;
      getRanchScene().hop(uid, 12);
      return;
    }
    if (p.type === 'fuse') {
      if (uid === p.sourceUid) { state.pending = null; return; }
      state.modal = { type: 'confirm-fuse', sourceUid: p.sourceUid, targetUid: uid };
      return;
    }
    if (p.type === 'egg-fuse') {
      applyItem(p.index, uid);
      return;
    }
    if (state.run.shop[p.index].category === 'egg') return; // prima bisogna scegliere 🐣 o 🧬
    applyItem(p.index, uid);
  },

  'replace-trait'({ index, uid, replace }) {
    const traitId = state.run.shop[Number(index)].id;
    react(buyItem(state.run, Number(index), { targetUid: uid, replaceTraitId: replace }), uid,
      (scene) => scene.mutate(uid, TRAITS[traitId].icon));
  },

  'start-fuse'({ uid }) {
    state.pending = { type: 'fuse', sourceUid: uid };
  },

  'confirm-fuse'({ source, target, trait }) {
    react(fuseCreatures(state.run, source, target, trait ?? null), target, (scene) => scene.mutate(target, '🧬'));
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
    resetRanchScene();
    state.screen = 'title';
    state.run = null;
  },
};

// ───────── Rendering ─────────

function screenHtml() {
  if (state.screen === 'title') return titleScreen({ isUnlocked: isStarterUnlocked });
  const run = state.run;
  switch (run.phase) {
    case 'ranch': return ranchScreen({ run, pending: state.pending, known: isKnown, selectedUid: selectedUid() });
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
  // Re-inserisce i canvas persistenti (se la schermata li prevede)
  root.querySelector('#arena-mount')?.append(arenaCanvas);
  const ranchMount = root.querySelector('#ranch-mount');
  if (ranchMount) {
    const scene = getRanchScene();
    ranchMount.append(ranchCanvas);
    scene.sync(state.run.team, { selectedUid: selectedUid(), targeting: !!state.pending });
    scene.start();
  } else {
    ranchScene?.stop();
  }
  const log = root.querySelector('#battle-log');
  if (log) log.scrollTop = log.scrollHeight;
}

// ───────── Avvio ─────────

export function startApp(element) {
  root = element;
  initTooltips();

  // Trascinamento delle tessere della dispensa sul pascolo
  initItemDrag(root, {
    onMove: (info) => {
      const scene = ranchScene;
      if (!scene) return;
      if (!info || !scene.isInside(info.clientX, info.clientY)) {
        scene.dropUid = null;
        scene.dropGround = false;
        return;
      }
      const p = scene.toScene(info.clientX, info.clientY);
      const uid = scene.creatureAt(p.x, p.y);
      scene.dropUid = uid;
      scene.dropGround = !uid && state.run.shop[info.index]?.category === 'egg';
    },
    onDrop: ({ clientX, clientY, index }) => {
      const scene = ranchScene;
      if (!scene || !scene.isInside(clientX, clientY)) return;
      const p = scene.toScene(clientX, clientY);
      applyItem(index, scene.creatureAt(p.x, p.y), p);
      render();
    },
  });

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
