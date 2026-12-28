const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

async function appWithBasketItem(name) {
  const app = loadApp();
  await app.search(name);
  app.run('addSpotlightItemToBasket()');
  return app;
}
const html = (app, id) => app.element(id).children.map(c => c.innerHTML).join('');

test('markup in a product name is shown as text in the basket and catalog', async () => {
  const app = await appWithBasketItem('<img src=x onerror=boom()>');
  for (const id of ['basket-items-list', 'catalog-cards-grid']) {
    assert.ok(!html(app, id).includes('<img'), id);
    assert.ok(html(app, id).includes('&lt;img'), id);
  }
});

test('markup in a product name is shown as text in the split details', async () => {
  const app = await appWithBasketItem('<img src=x onerror=boom()>');
  app.run('renderSplitDetails(computeSmartSplitArbitrage())');
  assert.ok(app.element('split-modal-content').innerHTML.includes('&lt;img'));
  assert.ok(!app.element('split-modal-content').innerHTML.includes('<img'));
});

test('a product name is never placed inside inline script', async () => {
  const app = await appWithBasketItem("Haldiram's bhujia");
  const cards = html(app, 'catalog-cards-grid');
  assert.ok(cards.includes('Haldiram&#39;s bhujia'));
  for (const [, handler] of cards.matchAll(/onclick="([^"]*)"/g)) {
    assert.ok(!/Haldiram/.test(handler), handler);
    assert.doesNotThrow(() => new Function(handler), handler);
  }
});
