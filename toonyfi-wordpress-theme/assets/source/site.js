import { getCart, getFavorites, saveFavorites, titleFor, reviewMode, reviewLink } from './store.js';
import { initCommerce, mountCart } from './commerce.js';
import { initGallery } from './gallery.js';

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
  const button = event.target.closest('[data-mode]');
  if (!button) return;
  choose(button.dataset.mode);
  try { sessionStorage.setItem('toonyfi.staging.canvas', button.dataset.mode); } catch { /* the preview still works */ }
});

const dialog = document.querySelector('#site-dialog');
const title = document.querySelector('#panel-title');
const panel = document.querySelector('#panel-content');
const drawerTriggers = document.querySelectorAll('.cart-button, .menu-toggle');
const shareUrl = new URL('/', location.origin).href;
let opener;
let refreshDrawer;
let pressedBackdrop = false;
let drawerGesture = null;
function outsideDialog(event) {
  if (event.target !== dialog) return false;
  const { left, top, right, bottom } = dialog.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}
dialog.addEventListener('pointerdown', (event) => { pressedBackdrop = outsideDialog(event); });
// Touch/pen swipes dismiss the open drawer. Mouse clicks are intentionally
// ignored so a normal close-button click can never be swallowed by drag logic.
dialog.addEventListener('pointerdown', (event) => {
  if (!dialog.open || event.pointerType === 'mouse' || event.target === dialog) return;
  drawerGesture = {id: event.pointerId, x: event.clientX, y: event.clientY, moved: false};
  dialog.classList.add('is-dragging');
  dialog.setPointerCapture?.(event.pointerId);
});
dialog.addEventListener('pointermove', (event) => {
  if (!drawerGesture || drawerGesture.id !== event.pointerId) return;
  const dx = event.clientX - drawerGesture.x;
  if (dx < 0 || Math.abs(dx) < 8) return;
  drawerGesture.moved = true;
  dialog.style.setProperty('--drawer-drag', `${Math.min(dx, 420)}px`);
  event.preventDefault();
});
function finishDrawerGesture(event) {
  if (!drawerGesture || drawerGesture.id !== event.pointerId) return;
  const dx = event.clientX - drawerGesture.x;
  const close = drawerGesture.moved && dx > Math.min(120, dialog.clientWidth * 0.22);
  drawerGesture = null;
  dialog.releasePointerCapture?.(event.pointerId);
  dialog.classList.remove('is-dragging');
  dialog.style.removeProperty('--drawer-drag');
  if (close) dialog.close();
}
dialog.addEventListener('pointerup', finishDrawerGesture);
dialog.addEventListener('pointercancel', finishDrawerGesture);
dialog.addEventListener('click', (event) => {
  if (pressedBackdrop && outsideDialog(event)) dialog.close();
  pressedBackdrop = false;
});

function updateDrawerTriggers(activeView) {
  for (const button of drawerTriggers) button.setAttribute('aria-expanded', String(button.dataset.panel === activeView));
}

async function shareSite(source) {
  const payload = { title: 'Toonyfi', text: 'Turn your photos into wearable cartoons with Toonyfi.', url: shareUrl };
  if (navigator.share) {
    try {
      await navigator.share(payload);
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  openPanel('share', source);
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
  if (name === 'cart') {
    title.textContent = 'Your Cart';
    const view = document.createElement('div');
    view.className = 'drawer-cart';
    view.innerHTML = '<div data-cart-items></div><p data-cart-message role="status" hidden></p><dl class="totals" data-summary></dl><div class="flow-actions"><a class="secondary" href="/cart/">View Full Cart</a><a class="primary" href="/checkout/" data-cart-actions hidden>Checkout</a></div>';
    const logo = document.querySelector('.header-brand img').cloneNode(true);
    logo.className = 'drawer-logo';
    logo.alt = 'Toonyfi';
    view.prepend(logo);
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
    panel.innerHTML = '<label for="share-url">Site link</label><input id="share-url" class="share-url" readonly><div class="flow-actions"><button type="button" class="primary">Copy link</button><a class="secondary">Share by email</a></div><p class="share-status" role="status"></p>';
    const input = panel.querySelector('input');
    input.value = shareUrl;
    panel.querySelector('a').href = `mailto:?subject=Toonyfi&body=${encodeURIComponent(`Turn your photos into wearable cartoons with Toonyfi.\n\n${shareUrl}`)}`;
    if (location.hostname.endsWith('.chatgpt.site')) {
      const notice = document.createElement('p');
      notice.className = 'share-notice';
      notice.textContent = 'This private staging link opens for people who have access.';
      panel.prepend(notice);
    }
    panel.querySelector('button').onclick = async () => {
      const state = panel.querySelector('[role="status"]');
      try {
        await navigator.clipboard.writeText(input.value);
        state.textContent = 'Link copied.';
      } catch {
        input.select();
        state.textContent = 'Copy the selected link.';
      }
    };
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
if (reviewMode) {
  const banner = document.createElement('span');
  banner.className = 'review-banner';
  banner.textContent = 'Review tour · Sample data';
  switcher.prepend(banner);
}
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
