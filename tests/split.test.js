const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const total = split => split && split.combinedTotal;

// A price for every store and product, except for scattered gaps like those in the real catalog
const MIXED_PRICES = `CATALOG.forEach((item, i) => {
  item.prices = {};
  Object.keys(STORES).forEach((id, j) => { if ((i * 5 + j * 3) % 7 !== 0) item.prices[id] = 20 + (i * 37 + j * 53 + i * j * 11) % 180; });
});`;

test('the split counts free-delivery thresholds, not just the lowest item prices', () => {
  const app = loadApp();
  // Item by item, only the first is cheaper at KPN: 290 + 25 delivery + 4 bag, and 215 at Country Delight, is 534.
  // Paying 2 more for the second item at KPN earns free delivery there: 302 + 4, and 205, is 511.
  app.run(`for (const id of Object.keys(STORES)) STORES[id].active = id === 'kpn' || id === 'country_delight';
    [[290, 320], [12, 10], [250, 205]].forEach(([kpn, country_delight], i) => { CATALOG[i].prices = { kpn, country_delight }; });
    basket = CATALOG.slice(0, 3).map(c => ({ itemId: c.id, qty: 1 }))`);
  assert.equal(total(app.run('computeSmartSplitArbitrage()')), 511);
});

test('a split never leaves a store with less than its minimum order', () => {
  const app = loadApp();
  // Onions alone at KPN would be cheapest, but 150 is below its minimum, so the potatoes go there too.
  app.run(`CATALOG.forEach(item => { item.prices = {}; });
    CATALOG[0].prices = { blinkit: 400, kpn: 150 };
    CATALOG[1].prices = { blinkit: 300, kpn: 600 };
    CATALOG[2].prices = { blinkit: 60, kpn: 70 };
    basket = CATALOG.slice(0, 3).map(c => ({ itemId: c.id, qty: 1 }))`);
  const split = app.run('computeSmartSplitArbitrage()');
  assert.deepEqual([split.storeB.id, split.itemsB.map(i => i.itemId)], ['kpn', ['onion_1kg', 'potato_1kg']]);
});

test('the split is the cheapest of every possible split, over 200 baskets', () => {
  const app = loadApp();
  // Reference answer: price every way of dividing the basket between every pair of stores.
  app.run(`function cheapestSplitByBruteForce() {
    const stores = Object.keys(STORES);
    let best = Infinity;
    for (let a = 0; a < stores.length; a++) for (let b = a + 1; b < stores.length; b++)
      for (let mask = 1; mask < (1 << basket.length) - 1; mask++) {
        const inA = basket.filter((_, i) => mask >> i & 1), inB = basket.filter((_, i) => !(mask >> i & 1));
        const costA = calculateStoreBasketCost(stores[a], inA), costB = calculateStoreBasketCost(stores[b], inB);
        if (costA && costB) best = Math.min(best, costA.total + costB.total);
      }
    return best === Infinity ? null : best;
  }`);
  app.run(MIXED_PRICES);
  const catalogSize = app.run('CATALOG.length');
  let splits = 0;
  for (let n = 0; n < 200; n++) {
    const basket = [];
    for (let i = 0; i < catalogSize; i++) if ((n * 7919 + i * 104729) % 11 < 5) basket.push([i, 1 + (n + i) % 3]);
    app.run(`basket = ${JSON.stringify(basket)}.map(([i, qty]) => ({ itemId: CATALOG[i].id, qty }))`);
    const expected = app.run('cheapestSplitByBruteForce()');
    assert.equal(total(app.run('computeSmartSplitArbitrage()')), expected, `basket ${n}`);
    if (expected !== null) splits++;
  }
  assert.ok(splits > 100, `only ${splits} baskets could be split`);
});

test('the split lists every basket item exactly once and its costs add up', () => {
  const app = loadApp();
  app.run(MIXED_PRICES);
  const split = app.run('computeSmartSplitArbitrage()');
  const ids = [...split.itemsA, ...split.itemsB].map(i => i.itemId).sort();
  assert.deepEqual(ids, app.run('basket.map(b => b.itemId).sort()'));
  assert.ok(split.itemsA.length > 0 && split.itemsB.length > 0);
  assert.equal(split.costA.total + split.costB.total, split.combinedTotal);
});

test('a one-item basket has no split', () => {
  const app = loadApp();
  app.run(`${MIXED_PRICES} basket = [{ itemId: "onion_1kg", qty: 3 }]`);
  assert.equal(app.run('computeSmartSplitArbitrage()'), null);
});

test('a 40-item basket is split without freezing the page', () => {
  const app = loadApp();
  app.run(MIXED_PRICES);
  app.run(`for (let i = 0; i < 40; i++) CATALOG.push({ ...CATALOG[i % 12], id: 'extra' + i,
    prices: Object.fromEntries(Object.entries(CATALOG[i % 12].prices).map(([s, p]) => [s, p + (i * 7) % 5])) });
    basket = CATALOG.slice(12).map(c => ({ itemId: c.id, qty: 1 }))`);
  const start = performance.now();
  app.run('computeSmartSplitArbitrage()');
  assert.ok(performance.now() - start < 2000, `${performance.now() - start}ms`);
});
