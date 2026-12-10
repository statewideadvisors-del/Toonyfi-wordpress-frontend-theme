import { getCart, getFavorites, saveFavorites, titleFor, reviewMode, reviewLink } from './store.js';
import { initCommerce, mountCart } from './commerce.js';
import { initGallery } from './gallery.js';
import { mountShare, requestShare } from './sharing.js';

const page = document.documentElement;
const params = new URLSearchParams(location.search);
page.classList.toggle('wireframe', params.get('wireframe') === '1');
const canvas = document.querySelector('.site-canvas');
const switcher = document.querySelector('.device-switcher');
const modes = ['auto', 'mobile', 'tablet', 'desktop', 'wide', 'ultra'];
const choose = (mode) => {
  canvas.dataset.mode = mode;
  for (const button of switcher.querySelectorAll('[data-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }
};

let version = 'auto';
try { version = sessionStorage.getItem('toonyfi.staging.canvas') ?? 'auto'; } catch { /* use Auto */ }
choose(modes.includes(version) && !page.classList.contains('wireframe') ? version : 'auto');
switcher.addEventListener('click', (event) => {
  const toggle = event.target.closest('.device-toggle');
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
    return;
  }
  const button = event.target.closest('[data-mode]');
  if (!button) return;
  choose(button.dataset.mode);
  try { sessionStorage.setItem('toonyfi.staging.canvas', button.dataset.mode); } catch { /* the preview still works */ }
});

const dialog = document.querySelector('#site-dialog');
const title = document.querySelector('#panel-title');
const panel = document.querySelector('#panel-content');
const drawerTriggers = document.querySelectorAll('.cart-button, .menu-toggle');
let opener;
let refreshDrawer;
let pressedBackdrop = false;
let drawerGesture = null;
let suppressDrawerClick = false;
function outsideDialog(event) {
  if (event.target !== dialog) return false;
  const { left, top, right, bottom } = dialog.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}
dialog.addEventListener('pointerdown', (event) => { pressedBackdrop = outsideDialog(event); });
dialog.addEventListener('click', (event) => {
  if (pressedBackdrop && outsideDialog(event)) dialog.close();
  pressedBackdrop = false;
});

// Native dialogs do not provide a drawer gesture. Keep the gesture local to
// the open drawer, preserve vertical scrolling, and close only after a clear
// horizontal swipe toward the drawer's edge.
dialog.addEventListener('pointerdown', (event) => {
  if (!dialog.open || !['cart', 'menu'].includes(dialog.dataset.view) || event.target === dialog || event.button !== 0) return;
  drawerGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  dialog.classList.add('is-dragging');
  dialog.setPointerCapture?.(event.pointerId);
});
dialog.addEventListener('pointermove', (event) => {
  if (!drawerGesture || drawerGesture.id !== event.pointerId) return;
  const dx = event.clientX - drawerGesture.x;
  const dy = event.clientY - drawerGesture.y;
  if (Math.abs(dx) <= Math.abs(dy) || Math.abs(dx) < 5) return;
  drawerGesture.moved = true;
  const towardEdge = dialog.dataset.view === 'menu' ? Math.min(0, dx) : Math.max(0, dx);
  dialog.style.setProperty('--drawer-drag', `${towardEdge}px`);
  event.preventDefault();
});
function finishDrawerGesture(event) {
  if (!drawerGesture || drawerGesture.id !== event.pointerId) return;
  const dx = event.clientX - drawerGesture.x;
  const dy = event.clientY - drawerGesture.y;
  const view = dialog.dataset.view;
  const towardEdge = view === 'menu' ? dx < 0 : dx > 0;
  const shouldClose = drawerGesture.moved && Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.2 && towardEdge;
  if (drawerGesture.moved) suppressDrawerClick = true;
  drawerGesture = null;
  dialog.releasePointerCapture?.(event.pointerId);
  dialog.classList.remove('is-dragging');
  dialog.style.removeProperty('--drawer-drag');
  if (shouldClose) dialog.close();
}
dialog.addEventListener('pointerup', finishDrawerGesture);
dialog.addEventListener('pointercancel', finishDrawerGesture);
document.addEventListener('click', (event) => {
  if (!suppressDrawerClick) return;
  suppressDrawerClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);

function updateDrawerTriggers(activeView) {
  for (const button of drawerTriggers) button.setAttribute('aria-expanded', String(button.dataset.panel === activeView));
}

async function shareSite(source) {
  if (!await requestShare()) openPanel('share', source);
}

function keepReviewLinks(scope) {
  if (!reviewMode) return;
  for (const link of scope.querySelectorAll('a[href^="/"]')) {
    link.href = reviewLink(link.getAttribute('href'));
  }
}

function cartBadge() {
  const count = getCart().reduce((sum, item) => sum + item.quantity, 0);
  for (const badge of document.querySelectorAll('.cart-count')) {
    badge.hidden = count === 0;
    badge.textContent = count;
  }
  for (const button of document.querySelectorAll('.cart-button')) button.setAttribute('aria-label', count ? `Cart, ${count} items` : 'Cart');
  if (refreshDrawer && panel.contains(refreshDrawer.view)) refreshDrawer.render();
}

function mountFavorites() {
  panel.innerHTML = '<div data-favorites></div><p role="status" class="quiet"></p><a class="secondary" href="/#studio">Open the Studio</a>';
  const items = panel.querySelector('[data-favorites]');
  const status = panel.querySelector('[role="status"]');
  const studioLink = panel.querySelector('a');
  const selected = document.querySelector('[data-product][aria-pressed="true"]')?.dataset.product;
  function change(id, add) {
    const saved = getFavorites();
    if (add) saved.add(id);
    else saved.delete(id);
    if (!saveFavorites(saved)) { status.textContent = 'Favorites could not be saved in this browser.'; return; }
    render();
    (items.querySelector('[data-save-favorite], button') ?? studioLink).focus();
    status.textContent = `${titleFor(id)} ${add ? 'saved to' : 'removed from'} favorites.`;
  }
  function render() {
    const saved = getFavorites();
    items.replaceChildren();
    if (saved.size) {
      const list = document.createElement('ul');
      list.className = 'favorite-list';
      for (const id of saved) {
        const entry = document.createElement('li');
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'text-button';
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', `Remove ${titleFor(id)} from favorites`);
        remove.onclick = () => change(id, false);
        entry.append(titleFor(id), remove);
        list.append(entry);
      }
      items.append(list);
    } else {
      const empty = document.createElement('p');
      empty.textContent = 'Your saved products will appear here.';
      items.append(empty);
    }
    if (selected && !saved.has(selected)) {
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'primary';
      save.dataset.saveFavorite = '';
      save.textContent = `Save ${titleFor(selected)}`;
      save.onclick = () => change(selected, true);
      items.append(save);
    }
  }
  render();
}

function openPanel(name, source) {
  if (!dialog.open) opener = source;
  dialog.dataset.view = name;
  updateDrawerTriggers(name);
  panel.replaceChildren();
  refreshDrawer = null;
  const dialogHeader = dialog.querySelector('.dialog-header');
  dialogHeader.classList.remove('cart-dialog-header');
  dialogHeader.querySelector('.drawer-header-brand')?.remove();
  title.classList.remove('visually-hidden');
  if (name === 'cart') {
    title.textContent = 'Your Cart';
    title.classList.add('visually-hidden');
    dialogHeader.classList.add('cart-dialog-header');
    const headerBrand = document.createElement('a');
    headerBrand.className = 'drawer-header-brand';
    headerBrand.href = '/';
    const headerLogo = document.querySelector('.header-brand img').cloneNode(true);
    headerLogo.className = 'drawer-header-logo';
    headerLogo.alt = 'Toonyfi home';
    headerBrand.append(headerLogo);
    dialogHeader.prepend(headerBrand);
    const view = document.createElement('div');
    view.className = 'drawer-cart';
    view.innerHTML = '<div data-cart-items></div><p data-cart-message role="status" hidden></p><dl class="totals" data-summary></dl><div class="flow-actions"><a class="secondary" href="/cart/">View Full Cart</a><a class="primary" href="/checkout/" data-cart-actions hidden>Checkout</a></div>';
    const titleArt = document.createElement('img');
    titleArt.className = 'drawer-title-art';
    titleArt.src = '/assets/title-cart.webp';
    titleArt.alt = '';
    titleArt.width = 1080;
    titleArt.height = 540;
    view.prepend(titleArt);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'secondary drawer-close';
    close.textContent = 'Close cart';
    close.addEventListener('click', () => dialog.close());
    view.append(close);
    panel.append(view);
    refreshDrawer = { view, render: mountCart(view, true) };
  } else if (name === 'share') {
    title.textContent = 'Share Toonyfi';
    mountShare(panel, location.hostname.endsWith('.chatgpt.site'));
  } else if (name === 'menu') {
    title.textContent = 'Menu';
    panel.append(document.querySelector('#mobile-menu').content.cloneNode(true));
  } else if (name === 'favorites') {
    title.textContent = 'Favorites';
    mountFavorites();
  } else if (name === 'cookies') {
    title.textContent = 'Cookie Settings';
    panel.innerHTML = '<p>The preview uses browser storage for cart, checkout, favorites, and preview settings. Optional tracking is inactive in this build.</p><button class="primary" type="button" data-save-cookie>Use Essential Settings</button>';
    panel.querySelector('[data-save-cookie]').onclick = () => {
      try { localStorage.setItem('toonyfi.staging.cookie', 'essential'); } catch { /* account for blocked storage */ }
      document.querySelector('.cookie-banner')?.remove();
      dialog.close();
    };
  } else if (name === 'language') {
    title.textContent = 'Language';
    panel.textContent = 'English (EN) is available in this preview.';
  } else {
    title.textContent = name;
    panel.textContent = 'The profile address is pending for this private preview.';
  }
  keepReviewLinks(panel);
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('.dialog-header button').focus();
}

dialog.addEventListener('close', () => {
  if (dialog.open) return;
  updateDrawerTriggers();
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  else if (opener?.matches('[data-cookie-open]')) document.querySelector('[data-panel="cookies"]')?.focus({ preventScroll: true });
});
document.addEventListener('click', (event) => {
  const source = event.target.closest('[data-panel], [data-social], [data-share], [data-cookie-open]');
  if (!source) return;
  if (source.hasAttribute('data-share')) { void shareSite(source); return; }
  const name = source.dataset.panel ?? source.dataset.social ?? 'cookies';
  if (name === 'checkout') { location.assign(reviewLink('/checkout/')); return; }
  openPanel(name, source);
});
window.addEventListener('toonyfi:open-cart', (event) => openPanel('cart', event.detail));
window.addEventListener('toonyfi:cart', cartBadge);
window.addEventListener('storage', (event) => {
  if (event.key === 'toonyfi.staging.cart.v1') window.dispatchEvent(new Event('toonyfi:cart'));
});
cartBadge();
initCommerce();
keepReviewLinks(document);
if (reviewMode) switcher.querySelector('[data-review-label]').textContent = 'Sample data';
initGallery(document.querySelector('[data-gallery]'));

const form = document.querySelector('[data-contact-form]');
form?.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const link = form.querySelector('[data-send-email]');
  const body = `Name: ${data.get('name')}\nEmail: ${data.get('email')}\n\n${data.get('message')}`;
  link.href = `mailto:info@toonyfi.com?subject=${encodeURIComponent(data.get('subject'))}&body=${encodeURIComponent(body)}`;
  link.hidden = false;
  const status = form.querySelector('[data-contact-status]');
  status.hidden = false;
  status.textContent = 'Your draft is ready. Open it in your email app and review it before sending.';
  link.focus();
});
form?.addEventListener('input', () => {
  form.querySelector('[data-send-email]').hidden = true;
  form.querySelector('[data-contact-status]').hidden = true;
});

if (!page.classList.contains('wireframe')) {
  let needsNotice = false;
  try { needsNotice = !localStorage.getItem('toonyfi.staging.cookie'); } catch { /* Settings remain available in the footer. */ }
  if (needsNotice) {
    const box = document.createElement('aside');
    box.className = 'cookie-banner';
    box.setAttribute('aria-label', 'Browser privacy settings');
    box.innerHTML = '<p>This preview uses browser storage to keep your cart and preferences.</p><div><button class="secondary" type="button" data-cookie-open>Cookie Settings</button><button class="primary" type="button" data-cookie-dismiss>Got It</button></div>';
    box.querySelector('[data-cookie-dismiss]').onclick = () => {
      try { localStorage.setItem('toonyfi.staging.cookie', 'essential'); } catch { /* remove the notice for this page */ }
      box.remove();
    };
    const footer = document.querySelector('.site-footer');
    footer.parentNode.insertBefore(box, footer.nextSibling);
  }
}
