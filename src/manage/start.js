// What a new system starts with: the restaurant's own menu, prices and hours from the website's data files.
export const STOCK = [['chicken', 'Chicken', /\bchicken\b/i, 70], ['lamb', 'Lamb', /\blamb\b/i, 26], ['king-prawn', 'King prawn', /king prawn/i, 14], ['prawn', 'Prawn', /(?<!king )\bprawn\b/i, 24], ['nan', 'Nan bread', /\bnan\b/i, 60]];
export const stockFor = (name, grp) => grp === 'Nan Breads' ? (/\bnan\b/i.test(name) ? 'nan' : '') : STOCK.find(([id, , re]) => id !== 'nan' && re.test(name))?.[0] || '';
export function cutFor(cat, grp, name) {
  if (/rice/i.test(name)) return 'pilau'; if (/biriany/i.test(name)) return 'biryani'; if (/\bnan\b|paratha|chapati/i.test(name)) return 'naan'; if (/\bsag\b|almashriqi|bhindi/i.test(name)) return 'saag';
  if (/Starters|Tandoori/.test(cat)) return /grill|shashlik/i.test(name) && cat !== 'Starters' ? 'mixed-grill' : /tikka|kebab|tandoori/i.test(name) ? 'chicken-tikka' : '';
  if (/Sundr|English/i.test(grp) || /papadom|chutney|chips|omelette|salad/i.test(name)) return '';
  if (/jalfrazi|khorai|chatoki|balti/i.test(name)) return 'karahi'; if (/mossala|passanda|butter/i.test(name)) return 'tikka-masala'; if (/kurma|kashmir|malaya|delight|badami/i.test(name)) return 'prawn-curry';
  return 'lamb-curry';
}
// Example floor until the owner arranges the real one
export const PLAN = [[2, 9, 17], [4, 29, 17], [4, 50, 17], [2, 71, 17], [2, 91, 17], [6, 14, 50], [4, 38, 50], [4, 60, 50], [6, 84, 50], [2, 9, 83], [4, 29, 83], [2, 50, 83], [4, 71, 83], [2, 91, 83]].map(([seats, x, y], i) => ({ id: i + 1, seats, x, y }));
const p = v => Math.round(v * 100);
export const TEAM = { receptionist: true, orders: true, tables: true, stock: true, sales: true };
export const RULES = { partyMax: 8, orderMax: 15000, refundMax: 0, supplyMax: 0, awayDays: 60, foodPct: 30, appPct: 25, capacity: 40 };
export const beginning = (menu, web) => ({
  settings: { name: 'The Indian Cottage Tandoori', address: '74-76 High Street, Shoreham-by-Sea', phone: web.phone1, hours: web.hours, auto: true, team: TEAM, rules: RULES,
    setMeal: { price: p(web.setMeal.price), extra: p(web.setMeal.surcharge) }, collection: { pct: web.collection.discountPct, min: p(web.collection.min) },
    delivery: { min: p(web.delivery.min), fee: p(web.delivery.fee), radius: web.delivery.radius }, target: { table: 20, collection: 25, delivery: 40 } },
  stock: STOCK.map(([id, name, , start]) => ({ id, name, start, low: Math.round(start * .3), cost: 0 })),
  items: (menu.items || menu).map((d, i) => ({ id: d.id, cat: d.cat, grp: d.group || '', name: d.name, descr: d.desc || '', price: p(d.price), cut: cutFor(d.cat, d.group || '', d.name), kitchen: true, sort: i,
    stock: stockFor(d.name, d.group || '') || null })),
  tables: PLAN,
});
