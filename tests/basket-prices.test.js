const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const ALL_PRICES = {
  blinkit: 108, zepto: 106, instamart: 110, flipkart_minutes: 98,
  bigbasket: 97, amazon_fresh: 102, kpn: 85, first_club: 95,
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
  assert.match(app.element('voice-spoken-verdict').textContent, /₹29/);
});
