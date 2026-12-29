const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

async function titleFor(query) {
  const app = loadApp();
  await app.search(query);
  return app.element('voice-matched-title').textContent;
}

for (const [query, wrongProduct] of [
  ['Amul Butter 500g', 'Amul Taaza Milk'],
  ['amul paneer', 'Amul Taaza Milk'],
  ['eggplant', 'Farm White Eggs'],
  ['price of ghee', 'India Gate'],
  ['coconut oil', 'Fortune'],
  ['Cow Ghee 1L', 'Country Delight'],
]) {
  test(`"${query}" does not show ${wrongProduct}`, async () => {
    assert.ok(!(await titleFor(query)).includes(wrongProduct), await titleFor(query));
  });
}

for (const [query, product] of [
  ['How much is 1kg onion?', 'Nashik Red Onions'],
  ['Cheapest Nandini milk 1L', 'Nandini Homogenised Toned Milk'],
  ['Nandini toned milk', 'Nandini Homogenised Toned Milk'],
  ['Aashirvaad Shudh Chakki Atta', 'Aashirvaad Superior MP Atta'],
  ['Best price for Basmati rice', 'India Gate Feast Rozzana Basmati Rice'],
  ['How much is tender coconut?', 'Pollachi Tender Coconut'],
  ['Eggs 12 pcs price', 'Farm White Eggs'],
  ['cow milk', 'Country Delight Cow Milk'],
  ['tomatoes', 'Farm Hybrid Tomatoes'],
  ['pyaz ka bhav kya hai', 'Nashik Red Onions'],
  ['oni', 'Nashik Red Onions'],
  ['basm', 'India Gate Feast Rozzana Basmati Rice'],
]) {
  test(`"${query}" shows ${product}`, async () => {
    assert.ok((await titleFor(query)).includes(product), await titleFor(query));
  });
}

test('every catalog item is found by its own name', async () => {
  const names = loadApp().run('CATALOG.map(c => c.name)');
  for (const name of names) assert.ok((await titleFor(name)).includes(name), name);
});

test('butter estimates are used for butter', async () => {
  const app = loadApp();
  await app.search('Amul Butter 500g');
  assert.equal(app.element('voice-matched-title').textContent, 'Amul Butter 500g (500 g)');
});

for (const query of ['pineapple', 'buttermilk', 'butter chicken']) {
  test(`"${query}" does not borrow another product's baseline price`, async () => {
    assert.ok((await titleFor(query)).endsWith('(1 pack)'), await titleFor(query));
  });
}

test('typing a word letter by letter leaves no half-typed products in the catalog', async () => {
  const app = loadApp();
  const before = app.run('CATALOG.length');
  for (const partial of ['sha', 'sham', 'shampoo']) await app.search(partial);
  assert.equal(app.run('CATALOG.length'), before);
  assert.ok(app.element('voice-matched-title').textContent.includes('Shampoo'));
});

test('a searched product can be added to the basket', async () => {
  const app = loadApp();
  await app.search('shampoo');
  app.run('addSpotlightItemToBasket(); addSpotlightItemToBasket();');
  assert.equal(app.run('basket.at(-1).qty'), 2);
  assert.equal(app.run('CATALOG.filter(c => c.name === "Shampoo").length'), 1);
});
