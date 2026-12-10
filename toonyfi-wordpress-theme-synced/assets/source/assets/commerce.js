import { catalog, sizes, money, titleFor, unitPrice, subtotal, getCart, saveCart, createItem, getDraft, saveDraft, getOrder, submitDemoOrder, sampleOrder, reviewMode, reviewLink } from './store.js';
import { artworkImages, isReference, perform, recoveryMessage } from './service-client.js';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function control(label, action, name, className = 'secondary') {
  const node = element('button', label, className);
  node.type = 'button';
  if (name) node.setAttribute('aria-label', name);
  node.addEventListener('click', action);
  return node;
}

const viewParams = new URLSearchParams(location.search);
const preview = viewParams.get('wireframe') === '1' && viewParams.get('state') === 'sample';
const addressText = (address) => [
  [address.first, address.last].filter(Boolean).join(' '),
  address.address, address.address2,
  [address.city, address.region, address.postal].filter(Boolean).join(' '),
  address.country, address.email,
].filter(Boolean).join('\n');

export function showSummary(container, items, quote) {
  const summary = container.querySelector('[data-summary]');
  if (!summary) return;
  const count = items.reduce((sum, { quantity }) => sum + quantity, 0);
  summary.replaceChildren();
  const entries = [
    [`Subtotal (${count} ${count === 1 ? 'item' : 'items'})`, money(quote?.subtotalCents ?? subtotal(items))],
  ];
  if (quote?.shippingCents == null && quote?.taxCents == null) entries.push(['Shipping and tax', 'Pending live checkout']);
  else {
    entries.push(['Shipping', quote.shippingCents == null ? 'Pending' : money(quote.shippingCents)]);
    entries.push(['Tax', quote.taxCents == null ? 'Pending' : money(quote.taxCents)]);
  }
  if (quote?.discountCents) entries.push(['Discount', money(-quote.discountCents)]);
  entries.push(['Demo total', money(quote?.totalCents ?? subtotal(items))]);
  for (const [term, value] of entries) summary.append(element('dt', term), element('dd', value));
  const lines = container.querySelector('[data-summary-lines]');
  if (lines) {
    lines.replaceChildren();
    for (const item of items) {
      const row = element('li');
      const product = catalog[item.product];
      if (product) {
        const image = new Image(36, 39);
        image.src = '/assets/' + product[2];
        image.alt = '';
        row.append(image);
      }
      row.append(element('span', item.quantity + ' × ' + item.title + ' · ' + item.details));
      lines.append(row);
    }
  }
}

export function renderItems(container, items, editable = false, compact = false, onChange) {
  const target = container.querySelector('[data-cart-items]');
  if (!target) return;
  target.replaceChildren();
  if (!items.length) {
    target.append(element('p', 'Your cart is empty.', 'quiet empty-state'));
    return;
  }
  const list = element('ul', undefined, 'order-items');
  for (const item of items) {
    const row = element('li', undefined, 'order-item');
    const product = catalog[item.product];
    if (product) {
      const img = new Image(110, 110);
      const sampleArt = item.sampleArt === 'gallery-caricature.webp' && item.product === 'light-blue';
      img.src = '/assets/' + (sampleArt ? 'gallery-caricature.webp' : product[2]);
      img.alt = '';
      row.append(img);
    }
    const info = element('div', undefined, 'order-item-info');
    info.append(element('h3', item.title), element('p', item.details, 'quiet'));
    if (item.artwork && Object.hasOwn(artworkImages, item.artwork.previewStyle)) {
      const mark = element('p', undefined, 'order-artwork');
      const art = new Image(38, 38);
      art.src = artworkImages[item.artwork.previewStyle];
      art.alt = `${item.artwork.previewStyle} sample artwork`;
      mark.append(art, document.createTextNode(item.artwork.placement === 'front-cap' ? 'Approved · Front of cap' : 'Approved · Center chest'));
      info.append(mark);
    }
    if (editable && product && !compact) {
      const group = element('div', undefined, 'variant-fields');
      const colorLabel = element('label', 'Color');
      const colors = element('select');
      for (const [key, [color, kind]] of Object.entries(catalog)) {
        if (kind === product[1]) colors.add(new Option(color, key, false, key === item.product));
      }
      colors.setAttribute('aria-label', 'Color for ' + item.title);
      colors.addEventListener('change', () => onChange(item, { product: colors.value, title: titleFor(colors.value) }, colors));
      colorLabel.append(colors);
      group.append(colorLabel);
      if (product[1] === 'T-shirt') {
        const sizeLabel = element('label', 'Size');
        const picker = element('select');
        for (const size of sizes) picker.add(new Option(size, size, false, size === item.size));
        picker.setAttribute('aria-label', 'Size for ' + item.title);
        picker.addEventListener('change', () => onChange(item, { size: picker.value }, picker));
        sizeLabel.append(picker);
        group.append(sizeLabel);
      }
      info.append(group);
    }
    row.append(info);
    const actions = element('div', undefined, 'line-actions');
    const total = element('strong', money(unitPrice(item) * item.quantity), 'line-price');
    if (editable) {
      const quantity = element('div', undefined, 'stepper');
      quantity.setAttribute('role', 'group');
      quantity.setAttribute('aria-label', 'Quantity for ' + item.title);
      const less = control('−', () => onChange(item, { quantity: item.quantity - 1 }, less), 'Decrease quantity for ' + item.title, '');
      const more = control('+', () => onChange(item, { quantity: item.quantity + 1 }, more), 'Increase quantity for ' + item.title, '');
      less.disabled = item.quantity <= 1;
      more.disabled = item.quantity >= 99;
      quantity.append(less, element('output', String(item.quantity)), more);
      actions.append(quantity, total);
      const edits = element('div', undefined, 'line-edits');
      if (!compact) edits.append(control('Duplicate', () => onChange(item, { duplicate: true }), 'Duplicate ' + item.title));
      edits.append(control('Remove', () => onChange(item, { remove: true }), 'Remove ' + item.title, 'text-button'));
      actions.append(edits);
    } else {
      actions.append(element('span', 'Qty ' + item.quantity, 'quiet'), total);
    }
    row.append(actions);
    list.append(row);
  }
  target.append(list);
}

export function mountCart(view, compact = false) {
  const useSample = preview && !compact;
  let lastRemoved = null;
  let scheduledFocus = null;
  const message = view.querySelector('[data-cart-message]');
  function announce(text, undo = false) {
    if (!message) return;
    message.hidden = false;
    message.replaceChildren(document.createTextNode(text));
    if (undo) {
      message.append(control('Undo', () => {
        const items = getCart();
        const position = Math.min(lastRemoved.position, items.length);
        items.splice(position, 0, lastRemoved.item);
        if (saveCart(items)) {
          lastRemoved = null;
          announce('Item restored to your cart.');
        }
      }, undefined, 'text-button'));
    }
  }
  function update(item, patch, focus) {
    if (useSample) return;
    let cart = getCart();
    const index = cart.findIndex(({ id }) => id === item.id);
    if (index < 0) return;
    const label = focus?.getAttribute('aria-label');
    if (label) scheduledFocus = { index, match: label.split(' for ')[0] };
    if (patch.remove) {
      lastRemoved = { item: cart[index], position: index };
      cart = cart.filter(({ id }) => id !== item.id);
    } else if (patch.duplicate) {
      cart.splice(index + 1, 0, { ...cart[index], id: crypto.randomUUID() });
    } else {
      const updated = { ...cart[index], ...patch };
      updated.details = [updated.style, updated.size, updated.nickname].filter(Boolean).join(' · ');
      cart[index] = updated;
    }
    if (!saveCart(cart)) {
      scheduledFocus = null;
      render();
      announce('The cart could not be updated. Check browser storage and try again.');
      return;
    }
    if (patch.remove) {
      announce('Item removed.', true);
      message?.querySelector('button')?.focus({ preventScroll: true });
    } else if (patch.duplicate) announce('Item duplicated.');
    else announce('Cart updated.');
  }
  function render() {
    const items = useSample ? sampleOrder().items : getCart();
    const actions = view.querySelector('[data-cart-actions]');
    if (actions) actions.hidden = items.length === 0;
    renderItems(view, items, true, compact, update);
    showSummary(view, items);
    if (scheduledFocus) {
      const row = view.querySelectorAll('.order-item')[scheduledFocus.index];
      const focus = [...row?.querySelectorAll('[aria-label]') ?? []].find((node) => node.getAttribute('aria-label').startsWith(scheduledFocus.match) && !node.disabled);
      (focus ?? row?.querySelector(':enabled'))?.focus({ preventScroll: true });
      scheduledFocus = null;
    }
  }
  render();
  view.removeAttribute('aria-busy');
  return render;
}

function gate(target, text, url, title) {
  const card = element('section', undefined, 'surface single-surface');
  card.append(element('h2', text));
  const link = element('a', title, 'primary');
  link.href = reviewLink(url);
  card.append(link);
  target.replaceChildren(card);
}

async function checkoutQuote(items, address) {
  const destination = { country: address.country, region: address.region, postal: address.postal };
  const quote = await perform('quote', { destination, subtotalCents: subtotal(items), items: items.map(({ id, product, size, quantity, artwork }) => ({ id, product, size, quantity, artwork })) });
  const cents = (value) => Number.isSafeInteger(value) && value >= 0;
  if (!isReference(quote?.quoteId) || typeof quote.available !== 'boolean' || !cents(quote.subtotalCents) || !cents(quote.discountCents) ||
    !cents(quote.totalCents) || ![quote.shippingCents, quote.taxCents].every(value => value == null || cents(value))) throw new Error('Invalid order quote');
  return quote;
}

export function initCommerce() {
  const cartView = document.querySelector('[data-cart-view]');
  if (cartView) window.addEventListener('toonyfi:cart', mountCart(cartView));
  const checkout = document.querySelector('[data-checkout-step]');
  const receipt = document.querySelector('[data-receipt]');
  if (reviewMode && cartView) {
    const note = cartView.querySelector('[data-summary-note]');
    if (note) note.textContent = 'Sample cart for the review tour.';
  }
  if (receipt) {
    const order = preview ? sampleOrder() : getOrder();
    if (!order) { gate(receipt, 'No demo order in this session', '/cart/', 'View Cart'); return; }
    receipt.querySelector('[data-order-reference]').textContent = 'Order ' + order.id;
    if (document.body.dataset.route === '/order-confirmation/') {
      const heading = document.querySelector('.page-heading');
      const artwork = heading.querySelector('[data-confirmation-art]');
      heading.querySelector('h1').replaceChildren(artwork.content.cloneNode(true));
      heading.append(element('p', 'Your demo order is ready.', 'quiet'));
    }
    const shipping = receipt.querySelector('[data-shipping-details]');
    if (shipping) shipping.textContent = addressText(order.address);
    showSummary(receipt, order.items, order.quote);
    renderItems(receipt, order.items);
  }
  if (!checkout) return;
  const cart = preview ? sampleOrder().items : getCart();
  let draft = preview ? sampleOrder().address : getDraft();
  const form = checkout.querySelector('[data-checkout-form]');
  const payment = checkout.querySelector('[data-payment-form]');
  if (!cart.length) { gate(checkout, 'Your cart is empty', '/#studio', 'Choose a Product'); return; }
  if (!form && !draft.email) { gate(checkout, 'Add your shipping details first', '/checkout/', 'Back to Checkout'); return; }
  showSummary(checkout, cart);
  renderItems(checkout, cart);
  const shipping = checkout.querySelector('[data-shipping-details]');
  if (shipping) shipping.textContent = addressText(draft);

  if (form) {
    for (const field of form.elements) if (field.name && draft[field.name]) field.value = draft[field.name];
    form.addEventListener('change', (event) => {
      if (preview || !event.target.name) return;
      event.target.removeAttribute('aria-invalid');
      draft = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
      saveDraft(draft);
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      draft = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
      const message = form.querySelector('[data-step-message]');
      const blank = [...form.elements].find((field) => field.required && !draft[field.name]);
      if (blank) {
        message.id = 'checkout-field-message';
        message.textContent = 'Fill in ' + blank.labels[0].textContent.trim() + '.';
        message.hidden = false;
        blank.setAttribute('aria-invalid', 'true');
        blank.setAttribute('aria-describedby', message.id);
        blank.focus();
        return;
      }
      if (preview) return;
      if (saveDraft(draft)) location.assign(reviewLink('/review-order/'));
      else { message.textContent = 'Checkout details could not be saved. Check browser storage and try again.'; message.hidden = false; }
    });
  }
  if (payment) {
    payment.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (preview) return;
      const action = payment.querySelector('button');
      if (action.disabled) return;
      const message = payment.querySelector('[data-step-message]');
      const outcome = new FormData(payment).get('outcome');
      action.disabled = true;
      message.textContent = 'Checking availability and totals…';
      message.hidden = false;
      const cartMatches = () => JSON.stringify(getCart()) === JSON.stringify(cart);
      try {
        if (!cartMatches()) throw new Error('cart-changed');
        const quote = await checkoutQuote(cart, draft);
        if (!cartMatches()) throw new Error('cart-changed');
        showSummary(checkout, cart, quote);
        if (!quote.available) {
          message.replaceChildren(document.createTextNode('An item is unavailable. '), Object.assign(element('a', 'Return to Cart'), { href: reviewLink('/cart/') }));
          return;
        }
        message.textContent = 'Processing demo payment…';
        const result = await perform('payment', { quoteId: quote.quoteId, outcome });
        if (!cartMatches()) throw new Error('cart-changed');
        if (result?.status === 'declined') { message.textContent = 'Demo payment declined. Choose the approve option and try again.'; return; }
        if (result?.status !== 'approved' || !submitDemoOrder(cart, draft, quote)) throw new Error('save-failed');
        location.assign(reviewLink('/order-confirmation/'));
      } catch (error) {
        if (error.message === 'cart-changed') message.replaceChildren(document.createTextNode('Your cart changed in another tab. '), Object.assign(element('a', 'Review your updated cart'), { href: reviewLink('/cart/') }));
        else if (error.message === 'save-failed') message.textContent = 'The demo order could not be saved. Your items are still in the cart.';
        else message.textContent = recoveryMessage(error, 'Checkout');
      } finally {
        action.disabled = false;
        action.focus();
      }
    });
  }
}
