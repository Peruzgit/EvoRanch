// Frammenti di interfaccia riutilizzati da più schermate (chip, statistiche, suggerimenti).

import { ELEMENTS, ELEMENT_IDS, ARCHETYPES, FORMS } from '../../data/creatures.js';
import { TRAITS } from '../../data/items.js';
import { RULES } from '../../data/rules.js';
import { SYNERGIES } from '../../data/synergies.js';
import { battleStats, getDef, getArchetype, getElement, getStage, dominantAffinity } from '../sim/creature.js';
import { countElements } from '../sim/synergies.js';
import { tip } from './dom.js';

const STAGE_NAMES = ['Base', 'Stadio 1', 'Stadio 2'];

export function elementChip(el) {
  const e = ELEMENTS[el];
  return `<span class="chip el-${el}" ${tip(`Elemento ${e.name}: conta per le sinergie di squadra.`)}>${e.icon} ${e.name}</span>`;
}

export function traitChip(id) {
  const t = TRAITS[id];
  return `<span class="chip trait trait-${t.type}" ${tip(`${t.name} (${t.type})\n${t.desc}`)}>${t.icon} ${t.name}</span>`;
}

export function archetypeChip(id) {
  const a = ARCHETYPES[id];
  return `<span class="chip arch" ${tip(`${a.name}\n${a.desc}\nAbilità: ${a.ability.name}: ${a.ability.desc}`)}>${a.name.split(' /')[0]}</span>`;
}

export function stageChip(c) {
  return `<span class="chip stage">${STAGE_NAMES[getStage(c)]} · Lv ${c.level}</span>`;
}

export function statsBlock(c) {
  const s = battleStats(c);
  const tankNote = getArchetype(c) === 'tank' ? ' (incluso il +30% del Tank)' : '';
  const spdNote = c.traits.includes('scatto_fulmineo') ? ' (incluso Scatto Fulmineo)' : '';
  return `<div class="stats">
    <span ${tip(`Punti Vita${tankNote}`)}>❤ ${s.maxHp}</span>
    <span ${tip('Attacco: danno base di ogni colpo')}>⚔ ${s.atk}</span>
    <span ${tip(`Velocità: chi è più veloce agisce più spesso${spdNote}`)}>💨 ${s.spd}</span>
  </div>`;
}

export function affinityBars(c) {
  const max = Math.max(10, ...ELEMENT_IDS.map((el) => c.affinity[el]));
  return `<div class="affinity">${ELEMENT_IDS.map((el) => {
    const v = c.affinity[el];
    const e = ELEMENTS[el];
    return `<div class="aff" ${tip(`Affinità ${e.name}: ${v}\nL'affinità più alta decide l'elemento e l'evoluzione.`)}>
      <span>${e.icon}</span><i><b class="bg-${el}" style="width:${(v / max) * 100}%"></b></i><small>${v}</small>
    </div>`;
  }).join('')}</div>`;
}

// Suggerimento sulla prossima evoluzione. `known(formId)` dice se la forma è già stata scoperta:
// le forme sconosciute appaiono come "???".
export function evolutionHint(c, known) {
  const form = FORMS[c.formId];
  if (!form.evolutions.length) return '🏆 Forma finale';
  const name = (id) => (known(id) ? FORMS[id].name : '???');
  const nextLevel = RULES.stageLevels[form.stage + 1];
  if (form.stage === 0) {
    const dominant = dominantAffinity(c.affinity, form.element);
    const evo = form.evolutions.find((e) => e.element === dominant) ?? form.evolutions[0];
    const branches = form.evolutions.map((e) => `${ELEMENTS[e.element].icon} ${name(e.to)}`).join(' · ');
    return `<span ${tip(`Rami possibili: ${branches.replace(/<[^>]+>/g, '')}`)}>A Lv ${nextLevel} → <b>${name(evo.to)}</b> (secondo l'affinità dominante)</span>`;
  }
  const options = form.evolutions.map((e) => `<b>${name(e.to)}</b>: Lv ${nextLevel} + ${e.traits.map((t) => TRAITS[t].name).join(' o ')}`);
  return `→ ${options.join(' · ')}`;
}

export function synergyPanel(team) {
  const counts = countElements(team);
  const countsHtml = ELEMENT_IDS.map((el) =>
    `<span class="chip el-${el}" ${tip(`${ELEMENTS[el].name}: ${counts[el] ?? 0} creature`)}>${ELEMENTS[el].icon} ${counts[el] ?? 0}</span>`).join('');
  const list = SYNERGIES.map((s) => {
    const active = Object.entries(s.requires).every(([el, n]) => (counts[el] ?? 0) >= n);
    return `<span class="synergy ${active ? 'active' : ''}" ${tip(s.desc)}>${active ? '✨' : '○'} ${s.name}</span>`;
  }).join('');
  return `<div class="synergy-counts">${countsHtml}</div><div class="synergy-list">${list}</div>`;
}

export function creatureName(c) {
  return getDef(c).name;
}

export { getElement };
