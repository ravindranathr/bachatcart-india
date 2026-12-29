const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, SAMPLE_PRICES } = require('./load-app.js');

async function appWithBasketItem(name, setup = '') {
  const app = loadApp();
  app.run(setup);
  await app.search(name);
  app.run('addSpotlightItemToBasket()');
  return app;
}
const html = (app, id) => app.element(id).children.map(c => c.innerHTML).join('');

test('markup in a product name is shown as text in the basket and catalog', async () => {
  const app = await appWithBasketItem('<img src=x onerror=boom()>');
  for (const id of ['basket-items-list', 'catalog-cards-grid']) {
    assert.ok(!html(app, id).includes('<img src=x'), id);
    assert.ok(html(app, id).includes('&lt;img src=x'), id);
  }
});

test('markup in a product name is shown as text when the basket is split over two stores', async () => {
  const app = await appWithBasketItem('<img src=x onerror=boom()>', SAMPLE_PRICES);
  app.element('basket-items-list').children.length = 0;
  app.run('chooseTwoStores(true)');
  assert.equal(app.element('basket-items-list').children.length, 2);
  assert.ok(html(app, 'basket-items-list').includes('&lt;img src=x'));
  assert.ok(!html(app, 'basket-items-list').includes('<img src=x'));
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
