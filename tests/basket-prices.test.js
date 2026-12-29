const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, SAMPLE_PRICES } = require('./load-app.js');

const ALL_PRICES = {
  blinkit: 108, zepto: 106, instamart: 110, flipkart_minutes: 98,
  bigbasket: 97, amazon_fresh: 102, kpn: 85, country_delight: 95,
};

// Same shape as server.py: `prices` covers only the stores serving the PIN, `all_prices` covers every store.
function backendServing(...stores) {
  return async () => ({
    ok: true,
    json: async () => ({
      status: 'success', unit: '1 unit', category: 'staples', links: {},
      prices: Object.fromEntries(stores.map(s => [s, ALL_PRICES[s]])),
      all_prices: ALL_PRICES,
    }),
  });
}

test('searching for a catalog item leaves its price and the basket total alone', async () => {
  const app = loadApp({ fetchImpl: backendServing(...Object.keys(ALL_PRICES)) });
  const before = app.run('({ onion: CATALOG[0].prices, total: computeAllStoreRankings()[0].total })');
  await app.search('How much is 1kg onion?');
  assert.deepEqual(app.run('({ onion: CATALOG[0].prices, total: computeAllStoreRankings()[0].total })'), before);
  assert.ok(app.element('voice-spoken-verdict').textContent.includes(`₹${Math.min(...Object.values(before.onion))}`));
});

test('an item searched in one PIN still has a price at every compared store after moving PIN', async () => {
  const app = loadApp({ fetchImpl: backendServing('instamart', 'bigbasket', 'amazon_fresh', 'kpn') });
  app.run('updatePincodeLocation("641001")');
  await app.search('shampoo');
  app.run('basket = []; addSpotlightItemToBasket(); basket[0].qty = 3; updatePincodeLocation("560034")');
  const subtotals = app.run('Object.fromEntries(computeAllStoreRankings().map(r => [r.storeId, r.itemsSubtotal]))');
  assert.deepEqual(subtotals, { blinkit: 324, zepto: 318, instamart: 330, kpn: 255 });
});

test('a store with no price for a basket item is left out of the ranking', () => {
  const app = loadApp();
  app.run(`${SAMPLE_PRICES} delete CATALOG[0].prices.kpn`);
  assert.deepEqual(app.run('computeAllStoreRankings().map(r => r.storeId)'), ['blinkit']);
});

test('a split never assigns an item to a store that has no price for it', () => {
  const app = loadApp();
  app.run(`${SAMPLE_PRICES} delete CATALOG[0].prices.blinkit`);
  const split = app.run('computeSmartSplitArbitrage()');
  assert.deepEqual([...split.itemsA, ...split.itemsB].map(i => [i.itemId, i.unitPrice]).sort(), [['onion_1kg', 210], ['tomato_1kg', 220]]);
});
