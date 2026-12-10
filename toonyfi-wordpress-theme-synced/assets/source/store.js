export const reviewMode = new URLSearchParams(location.search).get('review') === '1';
const prefix = reviewMode ? 'toonyfi.review.' : 'toonyfi.staging.';
const cartKey = prefix + 'cart.v1';
const draftKey = prefix + 'checkout.v2';
const orderKey = prefix + 'order.v2';
const cartStorage = reviewMode ? 'sessionStorage' : 'localStorage';

export function reviewLink(path) {
  if (!reviewMode) return path;
  const url = new URL(path, location.origin);
  url.searchParams.set('review', '1');
  return url.pathname + url.search + url.hash;
}

export const catalog = {
  'light-pink': ['Light Pink', 'T-shirt', 'b0e60e2ec1f24c7f0452974c.png'],
  'light-blue': ['Light Blue', 'T-shirt', '9739fc572ddb2e41dd079462.png'],
  'mint-green': ['Mint Green', 'T-shirt', 'd698eb0c388920ddce3a33ed.png'],
  navy: ['Navy', 'T-shirt', '258a563d0f7813c0a1405c22.png'],
  'shirt-charcoal': ['Charcoal', 'T-shirt', '82f4ff7d32337bca5265676e.png'],
  coral: ['Coral', 'T-shirt', '1ab87fb00dcd4c4df74c95ca.png'],
  'stone-cap': ['Stone', 'Cap', '2c0cc5613f17718e2fdf1b4b.png'],
  'charcoal-cap': ['Charcoal', 'Cap', '367d2a3c2670af279f7c0871.png'],
};
export const sizes = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
export const money = (cents) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export const titleFor = (product) => catalog[product].slice(0, 2).join(' ');
export const unitPrice = (item) => catalog[item.product]?.[1] === 'Cap' || /\bCap$/i.test(item.title) ? 2499 : 2999;
export const subtotal = (items) => items.reduce((amount, item) => amount + unitPrice(item) * item.quantity, 0);

function read(storage, key, fallback) {
  try { return JSON.parse(window[storage].getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function write(storage, key, value) {
  try { window[storage].setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

const favoritesKey = 'toonyfi.staging.favorites.v1';
export function getFavorites() {
  const ids = read('localStorage', favoritesKey, []);
  return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && Object.hasOwn(catalog, id)) : []);
}
export function saveFavorites(ids) { return write('localStorage', favoritesKey, [...ids]); }

function itemInfo(item) {
  const [style, size, nickname = ''] = item.details?.split(' · ') ?? [];
  const product = Object.hasOwn(catalog, item.product) ? item.product
    : Object.keys(catalog).find((key) => titleFor(key) === item.title);
  return { ...item, product, style: item.style ?? style, size: item.size ?? size, nickname: item.nickname ?? nickname };
}

export function getCart() {
  const cart = read(cartStorage, cartKey, null) ?? (reviewMode ? sampleOrder().items : []);
  return Array.isArray(cart) ? cart.filter((item) => item && typeof item.id === 'string' &&
    typeof item.title === 'string' && typeof item.details === 'string' &&
    Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 99).map(itemInfo) : [];
}

export function saveCart(items) {
  if (!write(cartStorage, cartKey, items)) return false;
  window.dispatchEvent(new Event('toonyfi:cart'));
  return true;
}

export function createItem(product, style, size, nickname, quantity) {
  return {
    id: crypto.randomUUID(), product, title: titleFor(product), style, size, nickname, quantity,
    details: [style, size, nickname].filter(Boolean).join(' · '),
  };
}

export function getDraft() { return read('sessionStorage', draftKey, null) ?? (reviewMode ? sampleOrder().address : {}); }
export function saveDraft(draft) { return write('sessionStorage', draftKey, draft); }
export function getOrder() { return read('sessionStorage', orderKey, null) ?? (reviewMode ? sampleOrder() : null); }

export function submitDemoOrder(items, address) {
  const order = { id: 'DEMO-' + crypto.randomUUID().slice(0, 8).toUpperCase(), items, address, subtotal: subtotal(items) };
  if (!write('sessionStorage', orderKey, order)) return null;
  if (!saveCart([])) {
    try { window.sessionStorage.removeItem(orderKey); } catch { /* The order could not be committed. */ }
    return null;
  }
  try { window.sessionStorage.removeItem(draftKey); } catch { /* The saved receipt still works. */ }
  return order;
}

export function sampleOrder() {
  const items = [
    { ...createItem('light-blue', 'Caricature', 'L', '', 1), id: 'sample-light-blue', sampleArt: 'gallery-caricature.webp' },
    { ...createItem('charcoal-cap', 'Bobble Head', 'One Size', '', 1), id: 'sample-charcoal-cap' },
  ];
  const address = { email: 'shopper@example.com', first: 'Sample', last: 'Shopper', address: '100 Demo Lane', city: 'Sample City', region: 'CA', postal: '90210', country: 'United States' };
  return { id: 'DEMO-EXAMPLE', items, address, subtotal: subtotal(items) };
}
