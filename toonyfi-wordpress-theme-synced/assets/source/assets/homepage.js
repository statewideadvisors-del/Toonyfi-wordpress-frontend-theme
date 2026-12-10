import { createItem, getCart, saveCart } from './store.js';
import { artworkImages, isReference, perform, recoveryMessage } from './service-client.js';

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
  const approveButton = one('#approve-placement');
  const preview = one('#preview-result');
  const allowedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const sizes = [...selectSize.options].map((option) => option.value).filter(Boolean);
  let product = one('[data-product][aria-pressed="true"]');
  let style = one('[data-style][aria-pressed="true"]').dataset.style;
  let quantity = 1;
  let photo = null;
  let validatingPhoto = false;
  let photoRevision = 0;
  let designRevision = 0;
  let generated = null;
  let approved = null;
  let generating = false;
  let generationRequest;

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

  const placement = () => product.dataset.kind === 'Cap' ? 'front-cap' : 'center-chest';
  const sizeForProduct = () => product.dataset.kind === 'Cap' ? 'One Size' : selectSize.value;
  function renderPreview() {
    preview.hidden = !generated;
    one('#preview-instruction').hidden = !!generated;
    if (!generated) return;
    const place = placement();
    one('.preview-mockup').dataset.placement = place;
    one('#preview-product').src = product.querySelector('img').src;
    one('#preview-artwork').src = artworkImages[generated.previewStyle];
    one('#preview-artwork').alt = `${generated.previewStyle} sample artwork`;
    one('#placement-description').textContent = `Sample design · ${place === 'front-cap' ? 'Front of cap' : 'Center chest'}`;
    approveButton.textContent = approved ? 'Placement approved' : 'Approve placement';
    approveButton.disabled = !!approved;
  }

  function resetPlacement() {
    designRevision++;
    generationRequest?.abort();
    approved = null;
    renderPreview();
    if (generated) status('#cart-hint', 'Review the placement for your updated product.');
  }

  function resetGeneration() {
    generated = null;
    resetPlacement();
    if (!generating) one('#make-label').textContent = 'Make my Cartoon';
    status('#cart-hint', 'Make a demo cartoon in Section 2, then approve placement.');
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
    resetPlacement();
  }));
  selectSize.addEventListener('change', () => { syncSelection(); resetPlacement(); });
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
    let bitmap;
    if (typeof createImageBitmap === 'function') {
      try { bitmap = await createImageBitmap(file); } catch { /* Try the browser's image decoder. */ }
    }
    if (bitmap) {
      const pixels = bitmap.width * bitmap.height;
      bitmap.close();
      if (pixels > 40_000_000) throw new Error('Image dimensions exceed the preview limit');
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth * image.naturalHeight > 40_000_000) throw new Error('Image dimensions exceed the preview limit');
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
    photoInput.removeAttribute('aria-invalid');
    syncMakeButton();
    const invalid = 'Choose a readable JPG, PNG, or WEBP image up to 10 MB.';
    const acceptedType = allowedPhotoTypes.includes(file.type) || (!file.type && /\.(?:jpe?g|png|webp)$/i.test(file.name));
    if (!acceptedType || file.size > 10 * 1024 * 1024 || !file.size) {
      status('#generation-status', invalid, 'error');
      photoInput.setAttribute('aria-invalid', 'true');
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
      if (revision === photoRevision) {
        photoInput.setAttribute('aria-invalid', 'true');
        status('#generation-status', invalid, 'error');
      }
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
      photoInput.setAttribute('aria-invalid', 'true');
      photoInput.focus();
      return;
    }
    const revision = designRevision;
    generationRequest = new AbortController();
    generated = null;
    approved = null;
    renderPreview();
    generating = true;
    syncMakeButton();
    one('#make-label').textContent = 'Preparing demo…';
    status('#generation-status', `Preparing the ${style} demo…`);
    try {
      const result = await perform('artwork', { style }, generationRequest.signal);
      if (revision !== designRevision) return;
      if (!isReference(result?.artworkId) || result.previewStyle !== style) throw new Error('Invalid reference');
      generated = result;
      renderPreview();
      status('#generation-status', `${style} demo ready. Review the sample artwork in Section 3.`, 'success');
      status('#cart-hint', 'Approve the sample placement before adding the item.');
    } catch (error) {
      if (revision === designRevision) status('#generation-status', recoveryMessage(error, 'Cartoon generation'), 'error');
      else if (one('#generation-status').textContent.startsWith('Preparing the ')) status('#generation-status', 'Design updated. Make a new demo to continue.');
    } finally {
      generationRequest = null;
      generating = false;
      syncMakeButton();
      one('#make-label').textContent = 'Make my Cartoon';
    }
  });

  approveButton.addEventListener('click', async () => {
    if (!generated || approved || approveButton.disabled) return;
    const size = sizeForProduct();
    if (!size) {
      status('#cart-hint', 'Select a shirt size in Section 1.', 'error');
      selectSize.focus();
      return;
    }
    const revision = designRevision;
    const design = { artworkId: generated.artworkId, product: product.dataset.product, size, placement: placement() };
    approveButton.disabled = true;
    status('#cart-hint', 'Checking placement…');
    try {
      const result = await perform('placement', design);
      if (designRevision !== revision) return;
      if (!isReference(result?.placementId)) throw new Error('Invalid placement reference');
      approved = { ...design, placementId: result.placementId, previewStyle: generated.previewStyle };
      status('#cart-hint', 'Placement approved. Set the quantity and add this item.', 'success');
    } catch (error) {
      if (designRevision === revision) status('#cart-hint', recoveryMessage(error, 'Placement approval'), 'error');
    } finally {
      if (designRevision === revision) renderPreview();
    }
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
    if (!approved) {
      status('#cart-hint', generated ? 'Approve the sample placement first.' : 'Complete the cartoon demo in Section 2 first.', 'error');
      return;
    }
    const item = createItem(approved.product, style, approved.size, nickname.value.trim(), quantity, approved);
    if (!saveCart([...getCart(), item])) {
      status('#cart-hint', 'The cart could not be saved. Check browser storage and try again.', 'error');
      return;
    }
    approved = null;
    renderPreview();
    status('#cart-hint', 'Demo item added to your cart.', 'success');
    window.dispatchEvent(new CustomEvent('toonyfi:open-cart', { detail: one('#add-cart') }));
  });

  all('img[src]').forEach((image) => {
    const fallback = () => {
      if (image.alt) return; // Keep descriptive image text available.
      image.hidden = true;
    };
    image.addEventListener('error', fallback, { once: true });
    if (image.complete && !image.naturalWidth) fallback();
  });
  syncSelection();
})();
