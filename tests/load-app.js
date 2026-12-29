// Runs the real inline script from index.html against a minimal stand-in for the DOM.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createElement() {
  const classes = new Set();
  return {
    textContent: '',
    innerHTML: '',
    value: '',
    className: '',
    style: {},
    children: [],
    classList: {
      add: (...names) => names.forEach(n => classes.add(n)),
      remove: (...names) => names.forEach(n => classes.delete(n)),
      toggle: name => (classes.has(name) ? classes.delete(name) : classes.add(name)),
      contains: name => classes.has(name),
    },
    appendChild(child) { this.children.push(child); },
    addEventListener() {},
    setAttribute() {},
    getAttribute() { return null; },
    scrollIntoView() {},
  };
}

// fetchImpl defaults to "no backend", which is how the static GitHub Pages build runs.
function loadApp({ fetchImpl = async () => { throw new Error('offline'); } } = {}) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];

  const elements = {};
  const document = {
    getElementById: id => (elements[id] ??= createElement()),
    createElement,
    querySelectorAll: () => [],
    addEventListener() {},
  };
  const alerts = [];
  const context = vm.createContext({
    document, console, setTimeout, clearTimeout, setInterval, clearInterval,
    AbortController, fetch: fetchImpl, alert: message => alerts.push(message),
    lucide: { createIcons() {} },
  });
  context.window = context;
  vm.runInContext(script, context);

  return {
    alerts,
    element: id => document.getElementById(id),
    // Evaluates in the page's scope and returns a plain copy, so deepEqual works across realms.
    run(code) {
      const value = vm.runInContext(code, context);
      return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    },
    search: query => vm.runInContext(`executeLivePriceSearch(${JSON.stringify(query)})`, context),
    showEstimate: text => vm.runInContext(`showEstimateFor(${JSON.stringify(text)})`, context),
  };
}

// Two products at round prices and one set of fees, so these tests do not change when real prices do.
// One store: Blinkit 530, KPN 550. Two stores: onions at KPN 220 and tomatoes at Blinkit 230 is 450.
const SAMPLE_PRICES = `
  for (const store of Object.values(STORES)) Object.assign(store, { deliveryFee: 30, freeDeliveryAbove: 200, handlingFee: 10, bagFee: 0 });
  CATALOG.forEach(item => { item.prices = {}; });
  CATALOG[0].prices = { blinkit: 300, kpn: 210 };
  CATALOG[1].prices = { blinkit: 220, kpn: 330 };
  basket = [{ itemId: 'onion_1kg', qty: 1 }, { itemId: 'tomato_1kg', qty: 1 }];`;

module.exports = { loadApp, SAMPLE_PRICES };
