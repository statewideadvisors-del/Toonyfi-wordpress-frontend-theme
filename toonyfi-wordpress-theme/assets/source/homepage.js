import { createItem, getCart, saveCart } from './store.js';

(() => {
  const one = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const products = all('[data-product]');
  const styles = all('[data-style]');
  const selectSize = one('#size');
  const photoInput = one('#photo');
  const nickname = one('#nickname');
  const uploadArea = one('#upload-area');
  const photoName = one('#photo-name');
  const makeButton = one('.make-button');
  const allowedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const sizes = [...selectSize.options].map((option) => option.value).filter(Boolean);
  let product = one('[data-product][aria-pressed="true"]');
  let style = one('[data-style][aria-pressed="true"]').dataset.style;
  let quantity = 1;
  let photo = null;
  let validatingPhoto = false;
  let photoRevision = 0;
  let designRevision = 0;
  let generated = false;
  let generating = false;

  function status(selector, message, tone = 'info') {
    const element = one(selector);
    element.textContent = message;
    element.dataset.tone = tone;
  }

  function selectOnly(buttons, selected) {
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button === selected)));
  }

  function syncSelection() {
    const title = `${product.textContent.trim()} ${product.dataset.kind}`;
    const size = product.dataset.kind === 'Cap' ? 'One Size' : selectSize.value;
    one('#preview-details').textContent = [title, size, style].filter(Boolean).join(' · ');
  }

  function resetGeneration() {
    designRevision++;
    generated = false;
    if (!generating) one('#make-label').textContent = 'Make my Cartoon';
    status('#cart-hint', 'Complete the cartoon demo in Section 2 to add a demo item.');
  }

  products.forEach((button) => button.addEventListener('click', () => {
    product = button;
    selectOnly(products, button);
    const isCap = product.dataset.kind === 'Cap';
    const placeholder = selectSize.options[0];
    placeholder.textContent = isCap ? 'One Size' : 'Select size: XS–5XL';
    selectSize.disabled = isCap;
    if (isCap) selectSize.value = '';
    syncSelection();
  }));
  selectSize.addEventListener('change', syncSelection);
  styles.forEach((button) => button.addEventListener('click', () => {
    if (style === button.dataset.style) return;
    style = button.dataset.style;
    selectOnly(styles, button);
    resetGeneration();
    if (photo) status('#generation-status', `${style} selected. Make a new demo to continue.`);
    syncSelection();
  }));
  nickname.addEventListener('input', () => {
    const wasGenerated = generated;
    resetGeneration();
    if (wasGenerated) status('#generation-status', 'Nickname updated. Make a new demo to continue.');
  });

  function syncMakeButton() {
    makeButton.disabled = generating || validatingPhoto;
  }

  async function decodePhoto(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        bitmap.close();
        return;
      } catch {
        // Try the browser's image element decoder below.
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function setPhoto(file) {
    if (!file) return;
    const revision = ++photoRevision;
    photo = null;
    validatingPhoto = false;
    resetGeneration();
    photoName.hidden = true;
    syncMakeButton();
    const invalid = 'Choose a readable JPG, PNG, or WEBP image up to 10 MB.';
    const acceptedType = allowedPhotoTypes.includes(file.type) || (!file.type && /\.(?:jpe?g|png|webp)$/i.test(file.name));
    if (!acceptedType || file.size > 10 * 1024 * 1024 || !file.size) {
      status('#generation-status', invalid, 'error');
      return;
    }
    validatingPhoto = true;
    syncMakeButton();
    try {
      await decodePhoto(file);
      if (revision !== photoRevision) return;
      photo = file;
      photoName.textContent = file.name;
      photoName.hidden = false;
      status('#generation-status', 'Photo ready on this device. Choose a style and make a demo.');
    } catch {
      if (revision === photoRevision) status('#generation-status', invalid, 'error');
    } finally {
      if (revision === photoRevision) {
        validatingPhoto = false;
        syncMakeButton();
      }
    }
  }

  photoInput.addEventListener('change', () => {
    setPhoto(photoInput.files[0]);
    photoInput.value = '';
  });
  uploadArea.addEventListener('dragover', (event) => {
    event.preventDefault();
    uploadArea.setAttribute('data-dragging', '');
  });
  uploadArea.addEventListener('dragleave', () => uploadArea.removeAttribute('data-dragging'));
  uploadArea.addEventListener('drop', (event) => {
    event.preventDefault();
    uploadArea.removeAttribute('data-dragging');
    setPhoto(event.dataTransfer.files[0]);
  });
  one('#cartoon-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (generating || validatingPhoto) return;
    if (!photo) {
      status('#generation-status', 'Choose a photo first.', 'error');
      photoInput.focus();
      return;
    }
    const revision = designRevision;
    generating = true;
    syncMakeButton();
    one('#make-label').textContent = 'Preparing demo…';
    status('#generation-status', `Preparing the ${style} demo…`);
    await new Promise((resolve) => setTimeout(resolve, 450));
    generating = false;
    syncMakeButton();
    one('#make-label').textContent = 'Make my Cartoon';
    if (revision !== designRevision) {
      if (one('#generation-status').textContent.startsWith('Preparing the ')) {
        status('#generation-status', 'Design updated. Make a new demo to continue.');
      }
      return;
    }
    generated = true;
    status('#generation-status', `${style} demo ready. Cartoon generation is simulated on staging.`, 'success');
    status('#cart-hint', 'Set your quantity and add the demo item to your cart.');
  });

  function setQuantity(value) {
    quantity = Math.max(1, Math.min(99, value));
    one('#quantity').value = quantity;
    one('#less').disabled = quantity === 1;
    one('#more').disabled = quantity === 99;
  }
  one('#less').addEventListener('click', () => setQuantity(quantity - 1));
  one('#more').addEventListener('click', () => setQuantity(quantity + 1));

  one('#add-cart').addEventListener('click', () => {
    if (!generated) {
      status('#cart-hint', 'Complete the cartoon demo in Section 2 first.', 'error');
      return;
    }
    const size = product.dataset.kind === 'Cap' ? 'One Size' : selectSize.value;
    if (!size) {
      status('#cart-hint', 'Select a shirt size in Section 1.', 'error');
      selectSize.focus();
      return;
    }
    const item = createItem(product.dataset.product, style, size, nickname.value.trim(), quantity);
    if (!saveCart([...getCart(), item])) {
      status('#cart-hint', 'The cart could not be saved. Check browser storage and try again.', 'error');
      return;
    }
    status('#cart-hint', 'Demo item added to your cart.', 'success');
    window.dispatchEvent(new CustomEvent('toonyfi:open-cart', { detail: one('#add-cart') }));
  });

  all('img').forEach((image) => {
    const fallback = () => {
      if (image.alt) return; // Keep descriptive image text available.
      image.hidden = true;
    };
    image.addEventListener('error', fallback, { once: true });
    if (image.complete && !image.naturalWidth) fallback();
  });
  syncSelection();
})();
