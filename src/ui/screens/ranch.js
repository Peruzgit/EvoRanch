// Schermata del Ranch: pascolo animato (canvas), scheda visiva della creatura selezionata,
// dispensa a tessere (da trascinare sulle creature) e sinergie a icone.
// I testi descrittivi stanno nei tooltip: a schermo restano icone, barre e numeri.

import { FORMS, ELEMENTS, ARCHETYPES, ELEMENT_IDS } from '../../../data/creatures.js';
import { FOODS, TRAITS, ITEM_CATEGORIES } from '../../../data/items.js';
import { RULES } from '../../../data/rules.js';
import { SYNERGIES } from '../../../data/synergies.js';
import { energyCost } from '../../sim/run.js';
import { battleStats, getElement, dominantAffinity } from '../../sim/creature.js';
import { countElements } from '../../sim/synergies.js';
import { spriteImg, eggImg, getSpriteUrl } from '../../render/sprites.js';
import { html, tip } from '../dom.js';
import { hud } from './hud.js';

export const ARCH_ICONS = { tank: '🛡', assassino: '🗡', tiratore: '🏹' };
const STAT_MAX = { hp: 220, atk: 45, spd: 32 }; // per la lunghezza delle barre

// ───────── Dispensa ─────────

function slotInfo(slot) {
  if (slot.category === 'food') {
    const f = FOODS[slot.id];
    return { visual: `<span class="tile-icon">${f.icon}</span>`, name: f.name, desc: `${f.desc}\n+${RULES.foodAffinityGain} affinità ${ELEMENTS[f.element].icon} · +1 livello`, element: f.element };
  }
  if (slot.category === 'mutation') {
    const t = TRAITS[slot.id];
    return { visual: `<span class="tile-icon">${t.icon}</span>`, name: `Mutazione: ${t.name}`, desc: `${t.desc}\nTrascinala su una creatura (max ${RULES.maxTraits} tratti).` };
  }
  const f = FORMS[slot.id];
  return {
    visual: eggImg(slot.id, 'tile-egg'),
    name: `Uovo di ${f.name}`,
    desc: `Sul prato: si schiude un ${f.name} ${ARCH_ICONS[f.archetype]}.\nSu una creatura: +1 livello e +${RULES.fusion.eggStatBonus * 100}% statistiche.`,
    element: f.element,
  };
}

function tile(run, slot, index, pending) {
  const info = slotInfo(slot);
  const selected = pending && pending.type !== 'fuse' && pending.index === index;
  const cost = energyCost(run, slot.category);
  const poor = run.coins < slot.price || run.energy < cost;
  if (slot.sold) return `<div class="tile sold" ${tip('Venduto')}><div class="tile-visual">✓</div></div>`;
  const choices = selected && slot.category === 'egg' && pending.type === 'slot'
    ? `<div class="tile-choices">
        <button class="btn tiny" data-action="egg-hatch" data-index="${index}" ${run.team.length >= RULES.maxTeam ? 'disabled' : ''} ${tip('Schiudi')}>🐣</button>
        <button class="btn tiny" data-action="egg-fuse" data-index="${index}" ${tip('Fondi in una creatura')}>🧬</button>
      </div>`
    : '';
  return html`
    <div class="tile cat-${slot.category} ${selected ? 'selected' : ''} ${poor ? 'poor' : ''}" ${info.element ? `data-element="${info.element}"` : ''}
         data-action="slot" data-index="${index}" data-drag-index="${index}" role="button" tabindex="0"
         ${tip(`${info.name}\n${info.desc}\n🪙 ${slot.price} · ⚡ ${cost}`)}>
      <div class="tile-visual">${info.visual}</div>
      ${choices || `<span class="tile-price">${slot.price}🪙</span>
      <span class="tile-cat">${ITEM_CATEGORIES[slot.category].name.split(' ')[0]}</span>`}
    </div>`;
}

// ───────── Scheda della creatura ─────────

function statBar(icon, label, value, max, cls) {
  return `<div class="stat-row" ${tip(label)}><span>${icon}</span><i><b class="${cls}" style="width:${Math.min(100, (value / max) * 100)}%"></b></i><small>${value}</small></div>`;
}

function levelPips(c) {
  const pips = Array.from({ length: RULES.stageLevels[2] }, (_, i) => {
    const lv = i + 1;
    const evo = RULES.stageLevels.includes(lv) && lv > 1;
    return `<span class="pip-lv ${c.level >= lv ? 'on' : ''} ${evo ? 'evo' : ''}"></span>`;
  }).join('');
  const extra = c.level > RULES.stageLevels[2] ? `<small>+${c.level - RULES.stageLevels[2]}</small>` : '';
  return `<div class="level-pips" ${tip(`Livello ${c.level}\nOgni cibo dà +1 livello. A Lv ${RULES.stageLevels[1]} e Lv ${RULES.stageLevels[2]} la creatura evolve (★).`)}><b>Lv ${c.level}</b>${pips}${extra}</div>`;
}

function evoPreview(c, known) {
  const form = FORMS[c.formId];
  if (!form.evolutions.length) return `<div class="evo-tree"><span class="evo-final" ${tip('Forma finale raggiunta')}>🏆</span></div>`;
  const img = (id) => (known(id)
    ? `<img class="sprite small" src="${getSpriteUrl(FORMS[id])}" alt="${FORMS[id].name}">`
    : `<img class="sprite small silhouette" src="${getSpriteUrl(FORMS[id])}" alt="???">`);
  const name = (id) => (known(id) ? FORMS[id].name : '???');
  const nextLv = RULES.stageLevels[form.stage + 1];

  if (form.stage === 0) {
    const dominant = dominantAffinity(c.affinity, form.element);
    const chosen = (form.evolutions.find((e) => e.element === dominant) ?? form.evolutions[0]).to;
    return html`<div class="evo-tree">
      ${form.evolutions.map((e) => `<div class="evo-opt ${e.to === chosen ? 'next' : ''}"
          ${tip(`${name(e.to)}\nA Lv ${nextLv} con affinità ${ELEMENTS[e.element].name} dominante${e.to === chosen ? '\n→ è la strada attuale' : ''}`)}>
          ${img(e.to)}<span>${ELEMENTS[e.element].icon}</span></div>`)}
    </div>`;
  }
  return html`<div class="evo-tree">
    ${form.evolutions.map((e) => {
      const has = e.traits.some((t) => c.traits.includes(t));
      return `<div class="evo-opt ${has ? 'next' : ''}" ${tip(`${name(e.to)}\nA Lv ${nextLv} + uno di questi tratti: ${e.traits.map((t) => TRAITS[t].name).join(', ')}`)}>
        ${img(e.to)}<span>${e.traits.map((t) => `<em class="${c.traits.includes(t) ? 'own' : ''}">${TRAITS[t].icon}</em>`).join('')}</span></div>`;
    })}
  </div>`;
}

function creatureDetail(run, c, known, pending) {
  if (!c) return '<p class="notice">Seleziona una creatura nel pascolo.</p>';
  const form = FORMS[c.formId];
  const s = battleStats(c);
  const el = getElement(c);
  const arch = ARCHETYPES[form.archetype];
  const traits = Array.from({ length: RULES.maxTraits }, (_, i) => {
    const t = c.traits[i] && TRAITS[c.traits[i]];
    return t
      ? `<span class="trait-badge ${t.type}" ${tip(`${t.name} (${t.type})\n${t.desc}`)}>${t.icon}</span>`
      : `<span class="trait-badge empty" ${tip('Slot tratto libero: trascina qui una Mutazione')}>＋</span>`;
  }).join('');
  const maxAff = Math.max(10, ...ELEMENT_IDS.map((e) => c.affinity[e]));
  const aff = ELEMENT_IDS.map((e) => `<div class="aff-mini" ${tip(`Affinità ${ELEMENTS[e].name}: ${c.affinity[e]}\nLa più alta decide elemento ed evoluzione.`)}>
      <span>${ELEMENTS[e].icon}</span><i><b class="bg-${e}" style="height:${(c.affinity[e] / maxAff) * 100}%"></b></i></div>`).join('');

  return html`
    <div class="detail-head">
      ${spriteImg(form, 'big')}
      <div>
        <h3 ${tip(form.desc)}>${form.name}</h3>
        <div class="badges">
          <span class="badge el-${el}" ${tip(`Elemento ${ELEMENTS[el].name}`)}>${ELEMENTS[el].icon}</span>
          <span class="badge" ${tip(`${arch.name}\n${arch.desc}\nAbilità: ${arch.ability.name}: ${arch.ability.desc}`)}>${ARCH_ICONS[form.archetype]}</span>
          ${run.team.length > 1 && !pending ? `<button class="badge btn-badge" data-action="start-fuse" data-uid="${c.uid}" ${tip('Fondi questa creatura in un\'altra: le passa un tratto e il 30% delle statistiche (1 ⚡)')}>🧬</button>` : ''}
        </div>
        ${levelPips(c)}
      </div>
    </div>
    <div class="detail-body">
      <div class="stat-bars">
        ${statBar('❤', `Punti Vita: ${s.maxHp}`, s.maxHp, STAT_MAX.hp, 'hp')}
        ${statBar('⚔', `Attacco: ${s.atk}`, s.atk, STAT_MAX.atk, 'atk')}
        ${statBar('💨', `Velocità: ${s.spd}`, s.spd, STAT_MAX.spd, 'spd')}
      </div>
      <div class="aff-group">${aff}</div>
    </div>
    <div class="detail-foot">
      <div class="traits-row">${traits}</div>
      <span class="evo-arrow-small" ${tip('Evoluzioni possibili')}>➜</span>
      ${evoPreview(c, known)}
    </div>`;
}

// ───────── Sinergie ─────────

function synergyBadges(team) {
  const counts = countElements(team);
  return SYNERGIES.map((s) => {
    const active = Object.entries(s.requires).every(([el, n]) => (counts[el] ?? 0) >= n);
    const icons = Object.entries(s.requires).map(([el, n]) => ELEMENTS[el].icon.repeat(n)).join('');
    return `<span class="syn-badge ${active ? 'active' : ''}" ${tip(`${s.name}${active ? ' (ATTIVA)' : ''}\n${s.desc}`)}>${icons}</span>`;
  }).join('');
}

// ───────── Schermata ─────────

function hintBar(run, pending) {
  if (!pending) return '';
  let text;
  if (pending.type === 'fuse') text = '🧬 Tocca la creatura che riceverà la fusione';
  else if (pending.type === 'egg-fuse') text = '🧬 Tocca la creatura in cui fondere l\'uovo';
  else if (run.shop[pending.index].category === 'egg') text = '🥚 Trascinalo sul prato o scegli 🐣 / 🧬';
  else text = '👆 Tocca o trascina su una creatura';
  return `<div class="pending-banner">${text}<button class="btn small ghost" data-action="cancel" ${tip('Annulla (Esc)')}>✕</button></div>`;
}

export function ranchScreen({ run, pending, known, selectedUid }) {
  const selected = run.team.find((c) => c.uid === selectedUid) ?? run.team[0];
  const portraits = Array.from({ length: RULES.maxTeam }, (_, i) => {
    const c = run.team[i];
    if (!c) return `<span class="portrait empty" ${tip('Posto libero: schiudi un uovo')}>＋</span>`;
    return `<button class="portrait ${c === selected ? 'selected' : ''}" data-action="creature" data-uid="${c.uid}" data-element="${getElement(c)}" ${tip(`${FORMS[c.formId].name} · Lv ${c.level}`)}>${spriteImg(FORMS[c.formId], 'mid')}</button>`;
  }).join('');

  return html`
    ${hud(run)}
    ${hintBar(run, pending)}
    <div class="ranch-grid">
      <div class="pasture-wrap">
        <div id="ranch-mount" class="ranch-mount"></div>
        <div class="team-strip">${portraits}</div>
      </div>
      <aside class="panel detail-panel">${creatureDetail(run, selected, known, pending)}</aside>
    </div>

    <section class="panel dispensa">
      <div class="tiles">${run.shop.map((slot, i) => tile(run, slot, i, pending))}</div>
      <button class="tile reroll" data-action="reroll" ${run.coins < RULES.shop.rerollCost ? 'disabled' : ''} ${tip(`Rinnova la dispensa (🪙 ${RULES.shop.rerollCost})`)}>
        <div class="tile-visual"><span class="tile-icon">🎲</span></div><span class="tile-price">${RULES.shop.rerollCost}🪙</span>
      </button>
      <div class="syn-wrap" ${tip('Sinergie di elemento: si attivano in battaglia')}>${synergyBadges(run.team)}</div>
    </section>

    <div class="action-bar">
      <span class="energy-big" ${tip('Energia: ogni azione nel Ranch ne costa 1')}>${Array.from({ length: RULES.energyPerRound }, (_, i) => `<span class="pip ${i < run.energy ? 'on' : ''}">⚡</span>`).join('')}</span>
      <button class="btn primary big" data-action="fight" ${run.team.length ? '' : 'disabled'}>⚔ Arena</button>
    </div>`;
}
