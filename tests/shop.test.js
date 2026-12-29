const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp, SAMPLE_PRICES } = require('./load-app.js');

const root = path.join(__dirname, '..');
// Renders into empty containers, as the test DOM does not clear children when innerHTML is reset
function redraw(app, code) {
  for (const id of ['catalog-cards-grid', 'basket-items-list']) app.element(id).children.length = 0;
  app.run(code);
  return id => app.element(id).children.map(child => child.innerHTML);
}

test('every catalog product has a photo in the repo', () => {
  for (const image of loadApp().run('CATALOG.map(c => c.image)')) {
    assert.ok(fs.statSync(path.join(root, image)).size > 0, image);
  }
});

test('the page loads no script from another site', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /<script[^>]+src=/);
});

test('every element the script looks up exists in the page', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ids = new Set([...html.matchAll(/\bid="([^"$]+)"/g)].map(m => m[1]));
  for (const [, id] of html.matchAll(/getElementById\('([^']+)'\)/g)) assert.ok(ids.has(id), id);
});

test('typing filters the products, by any name they go by', () => {
  const app = loadApp();
  const names = text => app.run(`searchMatches(${JSON.stringify(text)}).map(c => c.id)`);
  assert.deepEqual(names('milk'), ['nandini_milk_1l', 'amul_milk_500ml', 'cd_cow_milk_450ml']);
  assert.deepEqual(names('oni'), ['onion_1kg']);
  assert.deepEqual(names('aloo'), ['potato_1kg']);
  assert.deepEqual(names('pyaaz'), ['onion_1kg']);
  assert.deepEqual(names('aashirwad'), ['aashirvaad_atta_5kg']);
  assert.deepEqual(names('chaas'), []);  // buttermilk, not the start of chakki or chawal
  assert.deepEqual(names('coconut oil'), []);
  assert.equal(names('1 kg').length, app.run('CATALOG.length'));
});

test('a typed product that is not in the catalog gets a card, labelled as a placeholder', async () => {
  const app = loadApp();
  app.run('searchText = "shampoo"');
  app.element('catalog-cards-grid').children.length = 0;
  await app.showEstimate('shampoo');
  const cards = app.element('catalog-cards-grid').children.map(c => c.innerHTML);
  assert.equal(cards.length, 1);
  assert.match(cards[0], /Shampoo/);
  assert.match(cards[0], /placeholder price/i);
  assert.doesNotMatch(cards[0], /Save up to/);
  assert.equal(app.run('CATALOG.length'), 12);
  assert.match(app.element('search-message').textContent, /no price data/);
});

test('a product card shows the cheapest store and the most it can save', () => {
  const cards = redraw(loadApp(), `${SAMPLE_PRICES} renderApp()`)('catalog-cards-grid');
  const onion = cards.find(card => card.includes('Nashik Red Onions'));
  assert.match(onion, /₹210/);
  assert.match(onion, /at KPN Farm Fresh/);
  assert.match(onion, /Save up to ₹90/);
  assert.match(onion, /Compare 2 stores/);
});

test('the basket shows the cheapest single store, then the split when asked', () => {
  const app = loadApp();
  const one = redraw(app, `${SAMPLE_PRICES} renderApp()`)('basket-items-list');
  assert.equal(one.length, 1);
  assert.match(one[0], /Blinkit/);
  assert.equal(app.element('basket-total-cost').textContent, '₹530');
  assert.equal(app.element('plan-two-total').textContent, '₹450');

  const two = redraw(app, 'chooseTwoStores(true)')('basket-items-list');
  assert.equal(two.length, 2);
  assert.match(two[0], /Blinkit[\s\S]*Tomatoes/);
  assert.match(two[1], /KPN Farm Fresh[\s\S]*Nashik/);
  assert.equal(app.element('basket-total-cost').textContent, '₹450');
});

const UNCHECKED_STORES = { flipkart_minutes: 'Flipkart Minutes', bigbasket: 'BigBasket', amazon_fresh: 'Amazon Fresh', country_delight: 'Country Delight' };

test('a store whose prices nobody has checked is listed but never recommended', async () => {
  const app = loadApp();
  await app.search('shampoo');  // its placeholder figures cover every store
  for (const code of ['renderApp()', 'basket = []; addSpotlightItemToBasket()', "basket.push({ itemId: 'onion_1kg', qty: 1 }); renderApp()"]) {
    app.run(code);
    const { rankings, split } = app.run('({ rankings: computeAllStoreRankings().map(r => r.storeId), split: computeSmartSplitArbitrage() })');
    assert.ok(rankings.length > 0, code);
    const recommended = [...rankings, ...(split ? [split.storeA.id, split.storeB.id] : [])];
    for (const [id, name] of Object.entries(UNCHECKED_STORES)) {
      assert.ok(!recommended.includes(id), `${id} after ${code}`);
      assert.match(app.element('store-rankings-list').innerHTML, new RegExp(`disabled[^]*?${name}</b>[^]*?Prices not checked`), name);
    }
  }
});

test('comparing a product links to stores with no checked price, without inventing one', () => {
  const app = loadApp();
  app.element('voice-store-prices-grid').children.length = 0;
  app.run(`${SAMPLE_PRICES} compareStores('onion_1kg')`);
  const rows = app.element('voice-store-prices-grid').children.map(row => row.innerHTML);
  assert.equal(rows.length, 8);
  const countryDelight = rows.find(row => row.includes('Country Delight'));
  assert.match(countryDelight, /No checked price/);
  assert.match(countryDelight, /href="https:\/\/countrydelight\.in\/products"/);
  assert.doesNotMatch(countryDelight, /₹/);
  assert.ok(rows.findIndex(row => row.includes('No checked price')) >= 2, 'priced stores come first');
});

test('two stores are not offered when they cost more', () => {
  const app = loadApp();
  app.run(`${SAMPLE_PRICES} CATALOG[0].prices.kpn = 289; chooseTwoStores(true)`);
  assert.equal(app.run('basketPlan().useSplit'), true);
  app.run('CATALOG[0].prices.kpn = 290; chooseTwoStores(true)');
  assert.equal(app.run('basketPlan().useSplit'), false);
  assert.equal(app.element('plan-two-total').textContent, 'No saving');
});

test('a basket no single store can fill is split over two', () => {
  const app = loadApp();
  app.run(`${SAMPLE_PRICES} delete CATALOG[0].prices.blinkit; delete CATALOG[1].prices.kpn; renderApp()`);
  assert.equal(app.run('basketPlan().useSplit'), true);
  assert.match(app.element('plan-note').textContent, /No single store/);
  assert.match(app.element('store-rankings-list').innerHTML, /KPN Farm Fresh<\/b>[^]*?Some items not priced/);
});

test('unticking a store leaves it out of the prices and the basket', () => {
  const app = loadApp();
  const cards = redraw(app, `${SAMPLE_PRICES} toggleStore("kpn")`)('catalog-cards-grid');
  assert.match(cards.find(card => card.includes('Nashik Red Onions')), /₹300[\s\S]*at Blinkit[\s\S]*See the price/);
  assert.match(app.element('store-rankings-list').innerHTML, /Not compared/);
  app.run('toggleStore("kpn")');
  assert.doesNotMatch(app.element('store-rankings-list').innerHTML, /Not compared/);
});

test('with every store unticked the basket can still be edited', () => {
  const app = loadApp();
  const rows = redraw(app, 'Object.values(STORES).forEach(s => s.active = false); renderApp()')('basket-items-list');
  assert.match(rows.join(''), /Nashik Red Onions[\s\S]*One less/);
  assert.match(app.element('plan-note').textContent, /Tick at least one store/);
});

test('an empty basket says what to do next', () => {
  const app = loadApp();
  app.run('basket = []; renderApp()');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /id="basket-empty"[^>]*>[^<]*Add products/);
  assert.equal(app.element('basket-empty').hidden, false);
  assert.equal(app.element('basket-plan').hidden, true);
  assert.equal(app.element('stores-title').textContent, 'Stores that deliver to you');
  assert.equal(app.element('stores-columns').hidden, true);
});

test('delivery that is not free says how much more would make it free', () => {
  const app = loadApp();
  const rows = redraw(app, `${SAMPLE_PRICES} CATALOG[0].prices = { blinkit: 45 }; basket.pop(); renderApp()`)('basket-items-list');
  assert.match(rows[0], /Blinkit[\s\S]*Add ₹155 more for free delivery/);
});

test('KPN is not suggested for an order below its minimum of ₹199', () => {
  const app = loadApp();
  const atKpn = () => app.run("computeAllStoreRankings().some(r => r.storeId === 'kpn')");
  app.run("CATALOG[0].prices = { blinkit: 250, kpn: 198 }; basket = [{ itemId: 'onion_1kg', qty: 1 }]; renderApp()");
  assert.equal(atKpn(), false);
  assert.match(app.element('store-rankings-list').innerHTML, /KPN Farm Fresh<\/b>[^]*?Minimum order ₹199/);
  app.run('CATALOG[0].prices.kpn = 199; renderApp()');
  assert.equal(atKpn(), true);
});

test('Blinkit, Zepto and Instamart deliver free from ₹199', () => {
  const app = loadApp();
  for (const id of ['blinkit', 'zepto', 'instamart']) {
    const delivery = price => app.run(`CATALOG[0].prices.${id} = ${price}; calculateStoreBasketCost('${id}', [{ itemId: 'onion_1kg', qty: 1 }]).deliveryFee`);
    assert.ok(delivery(198) > 0, id);
    assert.equal(delivery(199), 0, id);
  }
});

test('the stores table lists only stores that serve the PIN code', () => {
  const app = loadApp();
  app.run('updatePincodeLocation("641001")');
  const table = app.element('store-rankings-list').innerHTML;
  assert.match(table, /KPN Farm Fresh/);
  assert.doesNotMatch(table, /Blinkit|Zepto/);
  assert.match(app.element('pincode-location-badge').textContent, /Coimbatore/);
});

test('Flipkart Minutes is listed in Coimbatore, in the table and when comparing a product', () => {
  const app = loadApp();
  app.run('updatePincodeLocation("641001")');
  assert.match(app.element('store-rankings-list').innerHTML, /Flipkart Minutes/);
  app.run("compareStores('onion_1kg')");
  assert.ok(app.element('voice-store-prices-grid').children.some(row => row.innerHTML.includes('Flipkart Minutes')));
});

test('Country Delight is listed in every city, with its morning delivery', () => {
  const app = loadApp();
  for (const prefix of app.run('Object.keys(PINCODE_DIRECTORY)')) {
    app.run(`updatePincodeLocation("${prefix}001")`);
    assert.match(app.element('store-rankings-list').innerHTML, /Country Delight<\/b><small>By 7 AM</, prefix);
  }
});

test('the page says when its prices were last checked', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /Prices are estimates, last checked in December 2026\./);
});

test('no milk pouch is listed above the price printed on it', () => {
  const app = loadApp();
  for (const [id, printed] of [['nandini_milk_1l', 54], ['amul_milk_500ml', 30]]) {
    const highest = app.run(`Math.max(...Object.values(CATALOG.find(c => c.id === '${id}').prices))`);
    assert.equal(highest, printed, id);
  }
});

test('every product can be compared, at two checked stores or more', () => {
  const app = loadApp();
  for (const [name, stores] of app.run('CATALOG.map(item => [item.name, rankedPrices(item).length])')) assert.ok(stores >= 2, name);
});

test('each store link opens a page that shows that store', () => {
  const app = loadApp();
  const link = id => app.run(`generateStoreSearchUrl('${id}', 'red onion')`);
  assert.equal(link('zepto'), 'https://www.zepto.com/search?query=red%20onion');
  assert.equal(link('kpn'), 'https://www.kpnfresh.com/search?q=red%20onion');
  // These three have no product search that works without signing in, so they open the store itself
  assert.equal(link('flipkart_minutes'), 'https://www.flipkart.com/flipkart-minutes-store');
  assert.equal(link('amazon_fresh'), 'https://www.amazon.in/alm/storefront?almBrandId=ctnow');
  assert.equal(link('country_delight'), 'https://countrydelight.in/products');
  assert.equal(app.run('STORES.kpn.homeUrl'), 'https://www.kpnfresh.com');
});
