const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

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
  assert.match(app.element('voice-spoken-verdict').textContent, /₹35/);
});

test('an item searched in one PIN still has a price at every store after moving PIN', async () => {
  const app = loadApp({ fetchImpl: backendServing('instamart', 'bigbasket', 'amazon_fresh', 'kpn') });
  app.run('updatePincodeLocation("641001")');
  await app.search('shampoo');
  app.run('basket = []; addSpotlightItemToBasket(); updatePincodeLocation("560034")');
  const subtotals = app.run('Object.fromEntries(computeAllStoreRankings().map(r => [r.storeId, r.itemsSubtotal]))');
  assert.deepEqual(subtotals, ALL_PRICES);
});

test('a store with no price for a basket item is left out of the ranking', () => {
  const app = loadApp();
  app.run('delete CATALOG[0].prices.country_delight; basket = [{ itemId: "onion_1kg", qty: 1 }, { itemId: "tomato_1kg", qty: 1 }]');
  const stores = app.run('computeAllStoreRankings().map(r => r.storeId)');
  assert.equal(stores.length, 7);
  assert.ok(!stores.includes('country_delight'));
});

test('a split never assigns an item to a store that has no price for it', () => {
  const app = loadApp();
  app.run('delete CATALOG[0].prices.country_delight');
  const split = app.run('computeSmartSplitArbitrage()');
  for (const item of [...split.itemsA, ...split.itemsB]) assert.equal(typeof item.unitPrice, 'number', item.itemId);
});
