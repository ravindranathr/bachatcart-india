const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load-app.js');

const parse = text => loadApp().run(`parseWhatsAppGroceryList(${JSON.stringify(text)})`);

for (const [line, itemId, qty] of [
  // Weights and volumes become the number of packs needed
  ['5kg atta', 'aashirvaad_atta_5kg', 1],
  ['5 kg atta', 'aashirvaad_atta_5kg', 1],
  ['7 kg atta', 'aashirvaad_atta_5kg', 2],
  ['10kg rice', 'india_gate_rice_5kg', 2],
  ['5kg onion', 'onion_1kg', 5],
  ['2.5 kg onion', 'onion_1kg', 3],
  ['500g onion', 'onion_1kg', 1],
  ['1/2 kg onion', 'onion_1kg', 1],
  ['2 litre amul milk', 'amul_milk_500ml', 4],
  ['salt 1kg', 'tata_salt_1kg', 1],
  // Counts
  ['2 nandini milk', 'nandini_milk_1l', 2],
  ['nandini milk 2', 'nandini_milk_1l', 2],
  ['3 amul milk 500ml', 'amul_milk_500ml', 3],
  ['500ml amul milk x 3', 'amul_milk_500ml', 3],
  ['atta 5kg x2', 'aashirvaad_atta_5kg', 2],
  ['tender coconut', 'tender_coconut_1pc', 1],
  ['3 tender coconut', 'tender_coconut_1pc', 3],
  // Eggs are counted in pieces but sold by the dozen
  ['12 eggs', 'eggs_12pcs', 1],
  ['15 eggs', 'eggs_12pcs', 2],
  ['2 dozen eggs', 'eggs_12pcs', 2],
  ['2 packs eggs', 'eggs_12pcs', 2],
  // Numbers that are not quantities
  ['2. onion 1kg', 'onion_1kg', 1],
  ['onion 1kg ₹40', 'onion_1kg', 1],
  ['onion Rs. 20', 'onion_1kg', 1],
]) {
  test(`"${line}" is ${qty} x ${itemId}`, () => {
    assert.deepEqual(parse(line).items, [{ itemId, qty }]);
  });
}

test('repeated items are added together', () => {
  assert.deepEqual(parse('1kg onion\n2kg onions').items, [{ itemId: 'onion_1kg', qty: 3 }]);
});

test('lines that match nothing are reported, not swapped for a lookalike', () => {
  assert.deepEqual(parse('1kg onion\n1 eggplant\nAmul Butter 500g'), {
    items: [{ itemId: 'onion_1kg', qty: 1 }],
    unmatched: ['1 eggplant', 'Amul Butter 500g'],
  });
});

test('importing tells the shopper which lines were skipped', () => {
  const app = loadApp();
  app.run('importGroceryList("2kg onion\\nEggplant")');
  assert.deepEqual(app.run('basket'), [{ itemId: 'onion_1kg', qty: 2 }]);
  assert.equal(app.alerts.length, 1);
  assert.match(app.alerts[0], /Eggplant/);
});

test('a list with no matches leaves the basket alone', () => {
  const app = loadApp();
  const before = app.run('basket');
  app.run('importGroceryList("Eggplant")');
  assert.deepEqual(app.run('basket'), before);
  assert.equal(app.alerts.length, 1);
});
