// Schermata dell'Arena: il canvas (inserito dall'app nel "mount") + pannelli HTML attorno.
//   modalità 'formation' → schieramento, info creature, sinergie
//   modalità 'battle'    → riquadro messaggi, velocità, cronaca, esito finale

import { RULES } from '../../../data/rules.js';
import { ELEMENTS } from '../../../data/creatures.js';
import { activeSynergies } from '../../sim/synergies.js';
import { getArchetype, getDef } from '../../sim/creature.js';
import { html, tip } from '../dom.js';
import { hud } from './hud.js';
import { stageChip, elementChip, archetypeChip, statsBlock, traitChip } from '../format.js';

function synergyList(team) {
  const list = activeSynergies(team);
  if (!list.length) return '<span class="notice">—</span>';
  return list.map((s) => {
    const icons = Object.entries(s.requires).map(([el, n]) => ELEMENTS[el].icon.repeat(n)).join('');
    return `<span class="syn-badge active" ${tip(`${s.name}\n${s.desc}`)}>${icons}</span>`;
  }).join(' ');
}

// Scheda della creatura sotto il mouse (aggiornata direttamente, senza ridisegnare la pagina)
export function unitInfoHtml(unit) {
  if (!unit) return '<p class="notice">👆 Passa sopra una creatura per i dettagli</p>';
  const c = unit.creature;
  const def = getDef(c);
  const traits = c.traits.length ? c.traits.map(traitChip).join('') : '<span class="notice">nessun tratto</span>';
  return html`
    <div class="unit-info-head">
      <b class="${unit.side === 'player' ? 'ally' : 'foe'}">${def.name}</b>
      <small>${unit.side === 'player' ? 'tua squadra' : def.boss ? 'BOSS' : 'avversario'} · ${unit.row === 0 ? 'Prima Linea' : 'Seconda Linea'}</small>
    </div>
    <div class="chips">${stageChip(c)} ${elementChip(unit.element)} ${archetypeChip(getArchetype(c))}</div>
    ${statsBlock(c)}
    <div class="chips traits">${traits}</div>
    <p class="notice">${def.desc}</p>`;
}

export function arenaScreen({ run, arena, speed }) {
  if (arena.mode === 'formation') {
    const enemy = run.upcoming.enemy;
    return html`
      ${hud(run)}
      <div class="arena-wrap"><div id="arena-mount" class="arena-mount"></div></div>
      <div class="arena-panels">
        <section class="panel">
          <p class="legend">
            ✋ Trascina sulle piattaforme
            <span ${tip('Prima Linea: riceve gli attacchi in mischia')}><span class="dot front"></span> Prima</span>
            <span ${tip('Seconda Linea: protetta dalla mischia, ideale per i Tiratori')}><span class="dot back"></span> Seconda</span>
          </p>
          <div id="unit-info" class="unit-info">${unitInfoHtml(null)}</div>
        </section>
        <section class="panel">
          <p><b class="ally">✨ Tu</b> ${synergyList(run.team)}</p>
          <p><b class="foe">✨ Avversari</b> ${synergyList(enemy.team)}</p>
          ${run.round === RULES.miniBossRound || run.round === RULES.bossRound ? '<p class="boss-warning">⚠ Round del Boss!</p>' : ''}
        </section>
      </div>
      <div class="action-bar">
        <button class="btn ghost" data-action="back-ranch">◀ Torna al Ranch</button>
        <button class="btn primary" data-action="start-battle">⚔ Combatti!</button>
      </div>`;
  }

  // battaglia
  const lb = run.lastBattle;
  const speeds = [1, 2].map((s) =>
    `<button class="btn small ${speed === s ? 'active' : ''}" data-action="speed" data-value="${s}" ${arena.ended ? 'disabled' : ''}>${s}x</button>`).join('');
  const outcome = arena.ended
    ? html`
      <section class="panel result ${lb.won ? 'win' : 'lose'}">
        <h2 class="result-title">${lb.won ? '🏆 Vittoria!' : '☠ Sconfitta'}</h2>
        <p>Round ${lb.round} · +${lb.income} 🪙 ${lb.won ? '' : '· −1 ❤'}</p>
        <button class="btn primary" data-action="continue">Continua ▶</button>
      </section>`
    : '';
  return html`
    ${hud(run)}
    <div class="arena-wrap">
      <div id="arena-mount" class="arena-mount"></div>
      <div class="battle-msg" id="battle-msg" aria-live="polite">${arena.message || '…'}</div>
    </div>
    <div class="battle-controls">
      <span class="notice">Velocità</span> ${speeds}
      <button class="btn small" data-action="skip" ${arena.ended ? 'disabled' : ''}>⏭ Salta</button>
    </div>
    ${outcome}
    <details class="battle-log panel">
      <summary>Cronaca della battaglia</summary>
      <ol id="battle-log">${arena.log.map((l) => `<li>${l}</li>`)}</ol>
    </details>`;
}
