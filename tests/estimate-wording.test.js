const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./load-app.js');

const LIVE_CLAIM = /\blive\b|\bping|real[- ]time|\d+\s*ms\b/i;
const visibleText = html => html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]*?(?:title|placeholder)="([^"]*)"[^>]*>/g, ' $1 ')
  .replace(/<[^>]+>/g, ' ');

function resultText(app) {
  return ['voice-matched-title', 'voice-spoken-verdict', 'live-scan-status-badge']
    .map(id => app.element(id).textContent)
    .concat(app.element('voice-store-prices-grid').children.map(c => visibleText(c.innerHTML)))
    .join(' ');
}

test('the page does not claim live prices', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const claim = visibleText(html).split('\n').find(line => LIVE_CLAIM.test(line));
  assert.equal(claim, undefined);
});

test('search results do not claim live prices, while loading or after', async () => {
  const app = loadApp();
  const search = app.search('Amul Butter 500g');
  const loading = resultText(app) + visibleText(app.element('voice-spoken-verdict').innerHTML);
  await search;
  assert.doesNotMatch(loading, LIVE_CLAIM);
  assert.doesNotMatch(resultText(app), LIVE_CLAIM);
});

test('the verdict says the price is an estimate', async () => {
  const app = loadApp();
  await app.search('onion');
  assert.match(app.element('voice-spoken-verdict').textContent, /^Estimated: KPN Farm Fresh .*₹\d+/);
});

test('a product with no price data is called a placeholder in the result and the basket', async () => {
  const app = loadApp();
  await app.search('shampoo');
  assert.match(app.element('voice-spoken-verdict').textContent, /No price data for Shampoo/);
  app.run('basket = []; addSpotlightItemToBasket()');
  assert.match(visibleText(app.element('basket-items-list').children.at(-1).innerHTML), /Placeholder: ₹/);
});

test('the placeholder flag from the backend is respected', async () => {
  const reply = basis => async () => ({ ok: true, json: async () => ({
    status: 'success', unit: '1 unit', category: 'staples', basis, all_prices: { blinkit: 50, zepto: 60 },
  }) });
  const known = loadApp({ fetchImpl: reply('baseline') });
  await known.search('shampoo');
  assert.match(known.element('voice-spoken-verdict').textContent, /^Estimated:/);
  const unknown = loadApp({ fetchImpl: reply('placeholder') });
  await unknown.search('shampoo');
  assert.match(unknown.element('voice-spoken-verdict').textContent, /No price data/);
});

test('a slow earlier search does not replace a newer result', async () => {
  let fail;
  const app = loadApp({ fetchImpl: () => new Promise((_, reject) => { fail = reject; }) });
  const slow = app.search('shampoo');
  await app.search('onion');
  fail(new Error('timeout'));
  await slow;
  assert.match(app.element('voice-matched-title').textContent, /Nashik Red Onions/);
});
