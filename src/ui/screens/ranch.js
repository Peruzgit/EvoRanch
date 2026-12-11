// Schermata del Ranch: squadra, shop (dispensa), sinergie.

import { FORMS, ELEMENTS, ARCHETYPES } from '../../../data/creatures.js';
import { FOODS, TRAITS, ITEM_CATEGORIES } from '../../../data/items.js';
import { RULES } from '../../../data/rules.js';
import { energyCost } from '../../sim/run.js';
import { spriteImg, eggImg } from '../../render/sprites.js';
import { html, tip } from '../dom.js';
import { hud } from './hud.js';
import { elementChip, traitChip, archetypeChip, stageChip, statsBlock, affinityBars, evolutionHint, synergyPanel, getElement } from '../format.js';

function slotInfo(slot) {
  if (slot.category === 'food') {
    const f = FOODS[slot.id];
    return {
      visual: `<span class="item-icon">${f.icon}</span>`,
      name: f.name,
      desc: `${f.desc} +${RULES.foodAffinityGain} affinità ${ELEMENTS[f.element].icon}, +1 livello.`,
      element: f.element,
    };
  }
  if (slot.category === 'mutation') {
    const t = TRAITS[slot.id];
    return { visual: `<span class="item-icon">${t.icon}</span>`, name: t.name, desc: `${t.desc} (${t.type})` };
  }
  const f = FORMS[slot.id];
  return {
    visual: eggImg(slot.id, 'small'),
    name: `Uovo di ${f.name}`,
    desc: `Schiudi: un nuovo ${f.name} (${ARCHETYPES[f.archetype].name.split(' /')[0]}). Fondi: +1 livello e +${RULES.fusion.eggStatBonus * 100}% statistiche a una creatura.`,
    element: f.element,
  };
}

function shopSlot(run, slot, index, pending) {
  const info = slotInfo(slot);
  const selected = pending?.index === index && (pending.type === 'slot' || pending.type === 'egg-fuse');
  const cost = energyCost(run, slot.category);
  const affordable = !slot.sold && run.coins >= slot.price && run.energy >= cost;
  const eggChoice = selected && slot.category === 'egg' && pending.type === 'slot'
    ? `<div class="egg-choice">
        <button class="btn small" data-action="egg-hatch" data-index="${index}" ${run.team.length >= RULES.maxTeam ? `disabled ${tip('Squadra al completo')}` : ''}>🐣 Schiudi</button>
        <button class="btn small" data-action="egg-fuse" data-index="${index}">🧬 Fondi</button>
      </div>`
    : '';
  return html`
    <div class="shop-slot cat-${slot.category} ${slot.sold ? 'sold' : ''} ${selected ? 'selected' : ''} ${affordable ? '' : 'unaffordable'}"
         ${slot.sold ? '' : `data-action="slot" data-index="${index}" role="button" tabindex="0"`}
         ${info.element ? `data-element="${info.element}"` : ''}>
      <div class="slot-visual">${info.visual}</div>
      <div class="slot-body">
        <small class="slot-cat">${ITEM_CATEGORIES[slot.category].name}</small>
        <b>${info.name}</b>
        <p>${info.desc}</p>
        ${eggChoice}
      </div>
      <div class="slot-price">${slot.sold ? 'Venduto' : `🪙 ${slot.price}<br>⚡ ${cost}`}</div>
    </div>`;
}

function creatureCard(run, c, pending, known) {
  const form = FORMS[c.formId];
  const targeting = pending && (pending.type === 'slot' || pending.type === 'egg-fuse' || pending.type === 'fuse');
  const isFuseSource = pending?.type === 'fuse' && pending.sourceUid === c.uid;
  const traitSlots = Array.from({ length: RULES.maxTraits }, (_, i) =>
    c.traits[i] ? traitChip(c.traits[i]) : `<span class="chip empty" ${tip('Slot tratto libero: compra una Mutazione')}>slot libero</span>`).join('');
  return html`
    <article class="creature-card ${targeting && !isFuseSource ? 'targetable' : ''} ${isFuseSource ? 'fuse-source' : ''}"
             data-action="creature" data-uid="${c.uid}" data-element="${getElement(c)}" ${targeting ? 'role="button" tabindex="0"' : ''}>
      <div class="card-top">
        ${spriteImg(form, 'big')}
        <div>
          <h3 ${tip(form.desc)}>${form.name}</h3>
          <div class="chips">${stageChip(c)} ${elementChip(getElement(c))} ${archetypeChip(form.archetype)}</div>
          ${statsBlock(c)}
        </div>
      </div>
      ${affinityBars(c)}
      <div class="chips traits">${traitSlots}</div>
      <p class="evo-hint">${evolutionHint(c, known)}</p>
      ${run.team.length > 1 && !pending ? `<button class="btn tiny ghost" data-action="start-fuse" data-uid="${c.uid}" ${tip('Sacrifica questa creatura per potenziarne un\'altra: le passa un tratto e il 30% delle statistiche. Costa 1 ⚡.')}>🧬 Fondi in…</button>` : ''}
    </article>`;
}

function pendingBanner(run, pending) {
  if (!pending) return '';
  let text = '';
  if (pending.type === 'fuse') {
    text = `Scegli la creatura che riceverà <b>${FORMS[run.team.find((c) => c.uid === pending.sourceUid).formId].name}</b>`;
  } else {
    const slot = run.shop[pending.index];
    const name = slotInfo(slot).name;
    if (pending.type === 'egg-fuse') text = `Scegli in quale creatura fondere <b>${name}</b>`;
    else if (slot.category === 'egg') text = `<b>${name}</b>: schiudilo o fondilo`;
    else if (slot.category === 'food') text = `Scegli chi nutrire con <b>${name}</b>`;
    else text = `Scegli chi riceve la mutazione <b>${name}</b>`;
  }
  return `<div class="pending-banner">${text} <button class="btn small ghost" data-action="cancel">Annulla (Esc)</button></div>`;
}

export function ranchScreen({ run, pending, known }) {
  const canFight = run.team.length > 0;
  return html`
    ${hud(run)}
    ${pendingBanner(run, pending)}
    <div class="ranch-layout">
      <section class="panel team-panel">
        <h2>Il tuo Ranch <small>(${run.team.length}/${RULES.maxTeam})</small></h2>
        <div class="team-grid">${run.team.map((c) => creatureCard(run, c, pending, known))}</div>
      </section>

      <section class="panel shop-panel">
        <h2>Dispensa</h2>
        <div class="shop">${run.shop.map((slot, i) => shopSlot(run, slot, i, pending))}</div>
        <button class="btn ghost" data-action="reroll" ${run.coins < RULES.shop.rerollCost ? 'disabled' : ''}
          ${tip('Sostituisce tutti gli oggetti della dispensa')}>🎲 Rinnova (🪙 ${RULES.shop.rerollCost})</button>
      </section>
    </div>

    <section class="panel">
      <h2>Sinergie</h2>
      ${synergyPanel(run.team)}
    </section>

    <div class="action-bar">
      <span class="notice">${run.energy > 0 ? `Ti restano ${run.energy} ⚡: usale prima di combattere!` : 'Energia esaurita: pronto per l\'Arena.'}</span>
      <button class="btn primary" data-action="fight" ${canFight ? '' : 'disabled'}>⚔ Vai all'Arena</button>
    </div>`;
}
