// Trasforma gli eventi della battaglia (src/sim/battle.js) in frasi in italiano.

import { ARCHETYPES, ELEMENTS } from '../../data/creatures.js';
import { SYNERGIES } from '../../data/synergies.js';

const synergyName = (id) => SYNERGIES.find((s) => s.id === id)?.name ?? id;
const abilityName = (id) => Object.values(ARCHETYPES).find((a) => a.ability.id === id)?.ability.name ?? id;

// `units` = result.initialUnits
export function eventText(e, units) {
  const u = (id) => {
    const unit = units.find((x) => x.id === id);
    if (!unit) return '?';
    return unit.side === 'player' ? `<b class="ally">${unit.name}</b>` : `<b class="foe">${unit.name}</b>`;
  };
  const sideName = (side) => (side === 'player' ? 'la tua squadra' : 'i nemici');

  switch (e.type) {
    case 'synergy': return `✨ Sinergia <b>${synergyName(e.synergyId)}</b> attiva per ${sideName(e.side)}`;
    case 'aoe': return `💥 Tempesta di Plasma: ${e.targets.map((t) => `${u(t.id)} −${t.damage}`).join(', ')}`;
    case 'shield': return `🛡 ${u(e.id)} ottiene uno scudo da ${e.amount}`;
    case 'heal': return `💚 ${u(e.id)} recupera ${e.amount} HP`;
    case 'attack': {
      const how = e.ranged ? 'bersaglia' : 'colpisce';
      const extra = [e.crit ? '<b class="crit">CRITICO!</b>' : '', e.absorbed ? `(${e.absorbed} assorbiti dallo scudo)` : ''].join(' ');
      return `${u(e.source)} ${how} ${u(e.target)}: −${e.damage} ${extra}`;
    }
    case 'reflect': return `🌵 ${u(e.source)} rimanda ${e.damage} danni a ${u(e.target)}`;
    case 'ability': return `⭐ ${u(e.id)} usa <b>${abilityName(e.abilityId)}</b>!`;
    case 'phase2': return `🌋 ${u(e.id)} si infuria! Recupera ${e.heal} HP e diventa di tipo ${ELEMENTS[e.element].icon} ${ELEMENTS[e.element].name}`;
    case 'fatigue': return '🔥 <b>Furia dell\'Arena</b>: i danni aumentano a ogni azione!';
    case 'death': return `💀 ${u(e.id)} è KO`;
    case 'end': {
      const why = e.reason === 'timeout' ? ' (tempo scaduto: conta la vita residua)' : '';
      return e.winner === 'player' ? `🏆 <b>Vittoria!</b>${why}` : `☠ <b>Sconfitta</b>${why}`;
    }
    default: return '';
  }
}
