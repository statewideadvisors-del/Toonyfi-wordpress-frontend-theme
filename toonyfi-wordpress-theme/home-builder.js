(function () {
  "use strict";
  const {store, product, styles, totals, money} = window.Toonyfi;
  const find = selector => document.querySelector(selector);
  const productButtons = [...document.querySelectorAll("[data-product]")];
  const styleButtons = [...document.querySelectorAll("[data-style]")];
  const size = find("#size-select");
  const nickname = find("#nickname");
  const quantity = find("#quantity-value");
  const input = find("#photo-input");
  const upload = find("#upload-button");
  const uploadStatus = find("#upload-status");
  const generate = find("#generate-button");
  const cartStatus = find("#cart-status");
  const preview = find("#preview");
  const drawer = find("#cart-drawer");
  const backdrop = find("#drawer-backdrop");
  const cartToggle = find("#cart-toggle");
  const menuToggle = find("#menu-toggle");
  const menuLinks = find("#menu-links");
  const prefsKey = "toonyfi-prefs";

  function getPreferences() {
    try { return JSON.parse(sessionStorage.getItem(prefsKey)) || {}; }
    catch { return {}; }
  }

  const previous = getPreferences();
  const requested = new URLSearchParams(window.location.search).get("product");
  const defaultProduct = "Light Blue";
  const selected = product(requested) ? requested : (product(previous.product) ? previous.product : defaultProduct);
  const state = {
    product: selected,
    style: styles.includes(previous.style) ? previous.style : styles[0],
    size: selected === previous.product && product(selected).sizes.includes(previous.size) ? previous.size : "",
    quantity: Number.isInteger(previous.quantity) && previous.quantity >= 1 && previous.quantity <= 10 ? previous.quantity : 1,
    photo: "",
    validating: false,
    artworkReady: false,
    loading: false,
    job: 0,
  };
  if (product(selected).type === "Cap") state.size = "One Size";
  nickname.value = typeof previous.nickname === "string" ? previous.nickname.slice(0, 24) : "";

  let lastAdded = null;
  let drawerOrigin = null;
  let photoVersion = 0;

  const example = document.createElement("div");
  example.className = "mockup";
  const exampleArt = document.createElement("span");
  exampleArt.className = "mockup-art";
  const exampleName = document.createElement("small");
  example.append(exampleArt, exampleName);
  const photo = document.createElement("img");
  photo.className = "photo-preview";
  photo.alt = "Your selected photo";
  const previewCaption = preview.querySelector("small");
  preview.insertBefore(example, previewCaption);
  preview.insertBefore(photo, previewCaption);

  function announce(node, message, error = false) {
    node.textContent = message;
    node.classList.toggle("error", error);
  }

  function preferenceData() {
    return {product: state.product, style: state.style, size: state.size, quantity: state.quantity, nickname: nickname.value.trim()};
  }

  function savePreferences() {
    try { sessionStorage.setItem(prefsKey, JSON.stringify(preferenceData())); }
    catch { /* The current page can still build a design without saved preferences. */ }
  }

  function selectSizeOptions() {
    const variant = product(state.product);
    size.replaceChildren();
    if (variant.type === "T-shirt") size.add(new Option("Select size: XS–5XL", ""));
    variant.sizes.forEach(value => size.add(new Option(value, value)));
    size.value = state.size;
    size.disabled = variant.type === "Cap";
  }

  function updatePreview() {
    const variant = product(state.product);
    preview.classList.toggle("ready", state.artworkReady);
    preview.setAttribute("aria-busy", String(state.loading));
    preview.querySelector("p").textContent = [variant.label, state.style, state.size].filter(Boolean).join(" · ");
    photo.hidden = !state.photo || state.artworkReady;
    if (state.photo && photo.getAttribute("src") !== state.photo) photo.src = state.photo;
    else if (!state.photo) photo.removeAttribute("src");
    example.hidden = !state.artworkReady;
    example.classList.toggle("mockup-cap", variant.type === "Cap");
    example.style.background = "linear-gradient(145deg," + variant.light + "," + variant.dark + ")";
    exampleArt.textContent = state.style === "Caricature" ? "★" : "✦";
    exampleName.textContent = nickname.value.trim() || "TOONYFI";
    previewCaption.textContent = state.artworkReady ? "Sample artwork · " + variant.label : "Your artwork preview appears here.";
    generate.disabled = state.loading || state.validating;
    generate.setAttribute("aria-busy", String(state.loading));
    generate.textContent = state.loading ? "Preparing preview…" : "✨ Make my Cartoon";
    quantity.textContent = state.quantity;
    find("#decrement").disabled = state.quantity <= 1;
    find("#increment").disabled = state.quantity >= 10;
  }

  function markSelection() {
    for (const button of [...productButtons, ...styleButtons]) {
      const selected = button.dataset.product === state.product || button.dataset.style === state.style;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
  }

  function cancelArtwork() {
    state.job += 1;
    state.loading = false;
    state.artworkReady = false;
    lastAdded = null;
  }

  productButtons.forEach(button => {
    button.setAttribute("aria-label", "Select " + product(button.dataset.product).label);
    button.addEventListener("click", () => {
      if (state.product === button.dataset.product) return;
      state.product = button.dataset.product;
      const variant = product(state.product);
      if (!variant.sizes.includes(state.size)) state.size = variant.type === "Cap" ? "One Size" : "";
      cancelArtwork();
      markSelection();
      selectSizeOptions();
      savePreferences();
      updatePreview();
      announce(cartStatus, "Product updated. Make a sample preview for this selection.");
    });
  });

  styleButtons.forEach(button => {
    button.setAttribute("aria-label", "Select " + button.dataset.style + " cartoon style");
    button.addEventListener("click", () => {
      if (state.style === button.dataset.style) return;
      state.style = button.dataset.style;
      cancelArtwork();
      markSelection();
      savePreferences();
      updatePreview();
      announce(cartStatus, "Cartoon style updated. Make a sample preview for this selection.");
    });
  });

  size.addEventListener("change", () => {
    state.size = size.value;
    savePreferences();
    updatePreview();
  });
  nickname.addEventListener("input", () => { savePreferences(); updatePreview(); });
  find("#increment").addEventListener("click", () => { state.quantity = Math.min(10, state.quantity + 1); savePreferences(); updatePreview(); });
  find("#decrement").addEventListener("click", () => { state.quantity = Math.max(1, state.quantity - 1); savePreferences(); updatePreview(); });

  async function choosePhoto(file) {
    if (!file) return;
    const version = ++photoVersion;
    cancelArtwork();
    if (state.photo) URL.revokeObjectURL(state.photo);
    state.photo = "";
    state.validating = false;
    updatePreview();
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
      announce(uploadStatus, "Choose a JPG, PNG, or WebP image up to 10 MB.", true);
      return;
    }
    const url = URL.createObjectURL(file);
    state.validating = true;
    updatePreview();
    try {
      const testImage = new Image();
      testImage.src = url;
      await testImage.decode();
      if (version !== photoVersion) {
        URL.revokeObjectURL(url);
        return;
      }
      state.photo = url;
      announce(uploadStatus, file.name + " is ready.");
    } catch {
      URL.revokeObjectURL(url);
      if (version === photoVersion) announce(uploadStatus, "This image could not be read. Choose another photo.", true);
    } finally {
      if (version === photoVersion) {
        state.validating = false;
        updatePreview();
      }
    }
  }

  upload.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    void choosePhoto(input.files[0]);
    input.value = "";
  });
  for (const eventName of ["dragover", "dragleave", "drop"]) {
    upload.addEventListener(eventName, event => {
      event.preventDefault();
      upload.classList.toggle("dragover", event.type === "dragover");
      if (event.type === "drop") void choosePhoto(event.dataTransfer?.files[0]);
    });
  }

  generate.addEventListener("click", () => {
    if (!state.photo) {
      announce(uploadStatus, "Choose a photo before preparing a preview.", true);
      upload.focus();
      return;
    }
    const job = ++state.job;
    state.loading = true;
    state.artworkReady = false;
    lastAdded = null;
    updatePreview();
    announce(cartStatus, "Preparing a sample preview.");
    window.setTimeout(() => {
      if (job !== state.job) return;
      state.loading = false;
      state.artworkReady = true;
      updatePreview();
      announce(cartStatus, "Sample preview ready. Add your item or go to checkout.");
    }, 500);
  });

  function renderCart() {
    const items = store.getCart();
    const summary = totals(items);
    find("#cart-badge").textContent = summary.count;
    cartToggle.setAttribute("aria-label", "Open cart, " + summary.count + (summary.count === 1 ? " item" : " items"));
    find("#drawer-total").textContent = money(summary.cents);
    find("#drawer-demo-total").textContent = money(summary.cents);
    find("#drawer-empty").hidden = items.length > 0;
    const list = find("#drawer-item");
    list.hidden = items.length === 0;
    list.replaceChildren(...items.map(item => {
      const row = document.createElement("p");
      row.textContent = item.quantity + " × " + product(item.product).label
        + " · " + [item.style, item.size, item.nickname].filter(Boolean).join(" · ");
      return row;
    }));
  }

  const background = [find(".skip-link"), find(".review-bar"), find(".site-header"), find("main"), find("footer")];
  function openCart(origin) {
    renderCart();
    drawerOrigin = origin;
    drawer.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    backdrop.hidden = false;
    document.body.classList.add("drawer-open");
    drawer.classList.add("open");
    background.forEach(node => { node.inert = true; });
    find("#drawer-close").focus();
  }
  function closeCart() {
    if (drawer.hidden) return;
    drawer.classList.remove("open");
    backdrop.hidden = true;
    document.body.classList.remove("drawer-open");
    background.forEach(node => { node.inert = false; });
    drawerOrigin?.focus();
    drawer.setAttribute("aria-hidden", "true");
    drawer.hidden = true;
  }

  cartToggle.addEventListener("click", event => { event.preventDefault(); openCart(cartToggle); });
  find("#view-cart").addEventListener("click", event => openCart(event.currentTarget));
  find("#drawer-close").addEventListener("click", closeCart);
  find("#drawer-close-action").addEventListener("click", closeCart);
  backdrop.addEventListener("click", closeCart);
  find(".drawer-action").addEventListener("click", () => window.location.assign("cart.html"));

  function addSelection() {
    if (!state.size) {
      announce(cartStatus, "Choose a size before adding this item.", true);
      size.focus();
      return false;
    }
    if (!state.artworkReady) {
      announce(cartStatus, "Prepare a sample cartoon preview first.", true);
      generate.focus();
      return false;
    }
    const selection = preferenceData();
    const items = store.addItem(selection);
    lastAdded = {id: items.at(-1).id, selection: JSON.stringify(selection)};
    announce(cartStatus, "Added to your cart.");
    return true;
  }

  find("#add-cart").addEventListener("click", event => {
    try { if (addSelection()) openCart(event.currentTarget); }
    catch (error) { announce(cartStatus, error.message, true); }
  });
  find("#checkout").addEventListener("click", () => {
    try {
      if (state.artworkReady) {
        const items = store.getCart();
        const added = lastAdded && lastAdded.selection === JSON.stringify(preferenceData())
          && items.some(item => item.id === lastAdded.id);
        if (!added && !addSelection()) return;
      }
      if (!store.getCheckout().canCheckout) {
        announce(cartStatus, "Choose a size and make a sample preview to begin checkout.", true);
        return;
      }
      window.location.assign("checkout.html");
    } catch (error) { announce(cartStatus, error.message, true); }
  });

  function setMenu(open) {
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menuLinks.classList.toggle("open", open);
  }

  menuToggle.addEventListener("click", () => setMenu(menuToggle.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", event => {
    if (!menuLinks.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (!drawer.hidden) closeCart();
      else if (menuLinks.classList.contains("open")) { setMenu(false); menuToggle.focus(); }
    }
    if (event.key === "Tab" && !drawer.hidden) {
      const controls = [...drawer.querySelectorAll("button, a[href]")];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener("storage", renderCart);
  window.addEventListener("pageshow", renderCart);
  markSelection();
  selectSizeOptions();
  savePreferences();
  updatePreview();
  renderCart();
})();
