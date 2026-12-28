const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const total = split => split && split.combinedTotal;

test('the split counts free-delivery thresholds, not just the lowest item prices', () => {
  const app = loadApp();
  app.run(`basket = [
    ['onion_1kg', 1], ['potato_1kg', 2], ['tata_salt_1kg', 1], ['fortune_oil_1l', 2],
    ['india_gate_rice_5kg', 2], ['nandini_milk_1l', 1], ['cd_cow_milk_1l', 1],
  ].map(([itemId, qty]) => ({ itemId, qty }))`);
  assert.equal(total(app.run('computeSmartSplitArbitrage()')), 1281);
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
        best = Math.min(best, calculateStoreBasketCost(stores[a], inA).total + calculateStoreBasketCost(stores[b], inB).total);
      }
    return best;
  }`);
  const catalogSize = app.run('CATALOG.length');
  for (let n = 0; n < 200; n++) {
    const basket = [];
    for (let i = 0; i < catalogSize; i++) if ((n * 7919 + i * 104729) % 11 < 5) basket.push([i, 1 + (n + i) % 3]);
    app.run(`basket = ${JSON.stringify(basket)}.map(([i, qty]) => ({ itemId: CATALOG[i].id, qty }))`);
    assert.equal(total(app.run('computeSmartSplitArbitrage()')), app.run('cheapestSplitByBruteForce()'), `basket ${n}`);
  }
});

test('the split lists every basket item exactly once and its costs add up', () => {
  const app = loadApp();
  const split = app.run('computeSmartSplitArbitrage()');
  const ids = [...split.itemsA, ...split.itemsB].map(i => i.itemId).sort();
  assert.deepEqual(ids, app.run('basket.map(b => b.itemId).sort()'));
  assert.ok(split.itemsA.length > 0 && split.itemsB.length > 0);
  assert.equal(split.costA.total + split.costB.total, split.combinedTotal);
});

test('a one-item basket has no split', () => {
  const app = loadApp();
  app.run('basket = [{ itemId: "onion_1kg", qty: 3 }]');
  assert.equal(app.run('computeSmartSplitArbitrage()'), null);
});

test('a 40-item basket is split without freezing the page', () => {
  const app = loadApp();
  app.run(`for (let i = 0; i < 40; i++) CATALOG.push({ ...CATALOG[i % 12], id: 'extra' + i,
    prices: Object.fromEntries(Object.entries(CATALOG[i % 12].prices).map(([s, p]) => [s, p + (i * 7) % 5])) });
    basket = CATALOG.slice(12).map(c => ({ itemId: c.id, qty: 1 }))`);
  const start = performance.now();
  app.run('computeSmartSplitArbitrage()');
  assert.ok(performance.now() - start < 2000, `${performance.now() - start}ms`);
});
