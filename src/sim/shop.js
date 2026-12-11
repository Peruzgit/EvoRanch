// Generazione degli slot dello shop.
// Uno slot è { category: 'food'|'mutation'|'egg', id, price, sold }
// (per le uova `id` è la forma base contenuta).

import { FOODS, TRAITS } from '../../data/items.js';
import { BASE_FORM_IDS } from '../../data/creatures.js';
import { RULES } from '../../data/rules.js';
import { rng } from './rng.js';
import { relicSum } from './relicEffects.js';

const POOLS = {
  food: Object.keys(FOODS),
  mutation: Object.keys(TRAITS),
  egg: BASE_FORM_IDS,
};

export function shopSlotCount(run) {
  return RULES.shop.slots + relicSum(run, 'extraShopSlots');
}

export function rollShop(run) {
  const r = rng(run.rng);
  run.shop = Array.from({ length: shopSlotCount(run) }, () => {
    const category = r.weighted(RULES.shop.weights);
    return { category, id: r.pick(POOLS[category]), price: RULES.shop.prices[category], sold: false };
  });
}
