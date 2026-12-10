import { artworkImages, isReference } from './service-client.js';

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
  'light-pink': ['Light Pink', 'T-shirt', 'product-light-pink.webp'],
  'light-blue': ['Light Blue', 'T-shirt', 'product-light-blue.webp'],
  'mint-green': ['Mint Green', 'T-shirt', 'product-mint-green.webp'],
  navy: ['Navy', 'T-shirt', 'product-navy.webp'],
  'shirt-charcoal': ['Charcoal', 'T-shirt', 'product-shirt-charcoal.webp'],
  coral: ['Coral', 'T-shirt', 'product-coral.webp'],
  'stone-cap': ['Stone', 'Cap', 'product-stone-cap.webp'],
  'charcoal-cap': ['Charcoal', 'Cap', 'product-charcoal-cap.webp'],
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

function artworkInfo(art) {
  if (art && isReference(art.artworkId) && isReference(art.placementId) && Object.hasOwn(artworkImages, art.previewStyle) &&
    ['center-chest', 'front-cap'].includes(art.placement)) {
    return { artworkId: art.artworkId, placementId: art.placementId, previewStyle: art.previewStyle, placement: art.placement };
  }
}

function itemInfo(item) {
  const [style, size, nickname = ''] = item.details?.split(' · ') ?? [];
  const product = Object.hasOwn(catalog, item.product) ? item.product
    : Object.keys(catalog).find((key) => titleFor(key) === item.title);
  return { ...item, product, style: item.style ?? style, size: item.size ?? size, nickname: item.nickname ?? nickname, artwork: artworkInfo(item.artwork) };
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

export function createItem(product, style, size, nickname, quantity, artwork) {
  return {
    id: crypto.randomUUID(), product, title: titleFor(product), style, size, nickname, quantity, artwork: artworkInfo(artwork),
    details: [style, size, nickname].filter(Boolean).join(' · '),
  };
}

export function getDraft() {
  const draft = read('sessionStorage', draftKey, null);
  if (draft && !Array.isArray(draft) && typeof draft === 'object') return draft;
  return reviewMode ? sampleOrder().address : {};
}
export function saveDraft(draft) { return write('sessionStorage', draftKey, draft); }
export function getOrder() {
  const order = read('sessionStorage', orderKey, null);
  if (order && typeof order.id === 'string' && Array.isArray(order.items) && order.address && typeof order.address === 'object') {
    return { ...order, items: order.items.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.details === 'string').map(itemInfo) };
  }
  return reviewMode ? sampleOrder() : null;
}

export function submitDemoOrder(items, address, quote) {
  const order = { id: 'DEMO-' + crypto.randomUUID().slice(0, 8).toUpperCase(), items, address, subtotal: subtotal(items), quote };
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
