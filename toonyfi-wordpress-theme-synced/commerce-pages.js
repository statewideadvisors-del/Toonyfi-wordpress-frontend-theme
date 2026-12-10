(function () {
  "use strict";
  const {store, catalog, product, totals, money} = window.Toonyfi;
  const page = document.body.dataset.commerce;
  const find = selector => document.querySelector(selector);

  function element(tag, content, className) {
    const node = document.createElement(tag);
    if (content) node.textContent = content;
    if (className) node.className = className;
    return node;
  }

  function announce(message, error = false) {
    const status = find("[data-status]");
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("error", error);
  }

  function perform(action) {
    try {
      action();
    } catch (error) {
      announce(error.message, true);
    }
  }

  function showStage(available) {
    find("[data-stage-content]").hidden = !available;
    find("[data-stage-empty]").hidden = available;
  }

  function renderProgress() {
    const progress = find("[data-commerce-progress]");
    if (!progress) return;
    const names = ["Cart", "Details", "Review", "Payment"];
    const pages = ["cart", "checkout", "review", "payment"];
    pages.forEach((step, i) => {
      const item = element("li", "");
      const number = element("span", String(i + 1), "commerce-step-number");
      item.append(number, document.createTextNode(names[i]));
      if (step === page) item.setAttribute("aria-current", "step");
      progress.append(item);
    });
  }

  function lineDetails(item) {
    return [item.style, item.size, item.nickname].filter(Boolean).join(" · ");
  }

  function renderSummary(items, chargedCents) {
    const where = find("[data-order-summary]");
    if (!where) return;
    const subtotal = totals(items);
    where.querySelector("[data-summary-count]").textContent =
      subtotal.count + (subtotal.count === 1 ? " item" : " items");
    where.querySelector("[data-summary-subtotal]").textContent = money(subtotal.cents);
    where.querySelector("[data-summary-total]").textContent = money(chargedCents ?? subtotal.cents);
    const list = where.querySelector("[data-summary-items]");
    if (list) list.replaceChildren(...items.map(item =>
      element("li", item.quantity + " × " + product(item.product).label + " · " + lineDetails(item))));
  }

  function showAddress(value, target) {
    target.replaceChildren(...[
      value.firstName + " " + value.lastName,
      value.address1,
      value.address2,
      [value.city, value.region, value.postalCode].join(" "),
      value.country,
      value.email,
    ].filter(Boolean).map(line => element("div", line)));
  }

  function optionField(title, values, selected, key, change) {
    const label = element("label", title, "commerce-select");
    const select = document.createElement("select");
    select.dataset.lineControl = key;
    values.forEach(([value, name]) => select.add(new Option(name, value)));
    select.value = selected;
    select.addEventListener("change", () => change(select.value));
    label.append(select);
    return label;
  }

  function cartLine(item, refresh) {
    const variant = product(item.product);
    const row = element("li", "", "commerce-line");
    row.dataset.line = item.id;
    const name = element("h3", variant.label);
    const meta = element("p", lineDetails(item), "commerce-line-meta");
    const price = element("strong", money(variant.cents * item.quantity), "commerce-line-price");
    const header = element("div", "", "commerce-line-title");
    header.append(name, price);
    row.append(header, meta);
    const controls = element("div", "", "commerce-line-controls");
    const update = (key, value) => perform(() => {
      store.updateItem(item.id, {[key]: value});
      refresh(item.id, key);
      announce("Cart updated.");
    });
    const colors = Object.entries(catalog).filter(([, entry]) => entry.type === variant.type)
      .map(([key, entry]) => [key, entry.label.replace(" " + entry.type, "")]);
    controls.append(optionField("Color", colors, item.product, "product", value => update("product", value)));
    if (variant.type === "T-shirt") {
      const sizes = variant.sizes.map(size => [size, size]);
      if (!item.size) sizes.unshift(["", "Select size"]);
      controls.append(optionField("Size", sizes, item.size, "size", value => update("size", value)));
    }
    controls.append(optionField("Quantity", Array.from({length: 10}, (_, i) => [i + 1, i + 1]),
      item.quantity, "quantity", value => update("quantity", Number(value))));
    const actions = element("div", "", "commerce-line-actions");
    for (const [label, key, operation] of [
      ["Duplicate", "duplicate", store.duplicateItem],
      ["Remove", "remove", store.removeItem],
    ]) {
      const button = element("button", label, "commerce-secondary");
      button.type = "button";
      button.dataset.lineControl = key;
      button.disabled = key === "duplicate" && !item.size;
      button.addEventListener("click", () => perform(() => {
        operation(item.id);
        refresh(key === "duplicate" ? item.id : null, key);
        announce(key === "duplicate" ? "Item duplicated." : "Item removed.");
      }));
      actions.append(button);
    }
    row.append(controls, actions);
    return row;
  }

  function cartPage() {
    const itemsList = find("[data-cart-lines]");
    function refresh(id, control) {
      const checkout = store.getCheckout();
      const {items, canCheckout} = checkout;
      itemsList.replaceChildren(...items.map(item => cartLine(item, refresh)));
      find("[data-cart-empty]").hidden = items.length > 0;
      find("[data-checkout-link]").hidden = !canCheckout;
      find("[data-cart-incomplete]").hidden = !items.length || canCheckout;
      renderSummary(items);
      if (control) {
        const next = [...itemsList.querySelectorAll("[data-line]")].find(line => line.dataset.line === id);
        const button = next?.querySelector(`[data-line-control="${control}"]`) || find("[data-continue]");
        button.focus();
      }
    }
    refresh();
    window.addEventListener("storage", () => refresh());
    window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
  }

  function checkoutPage() {
    const view = store.getCheckout();
    let displayedItems = view.items;
    showStage(view.canCheckout);
    if (!view.canCheckout) return;
    renderSummary(view.items);
    const form = find("[data-checkout-form]");
    if (view.details) {
      Object.entries(view.details).forEach(([key, value]) => { form.elements.namedItem(key).value = value; });
    }
    find("[data-sample-details]").addEventListener("click", () => {
      const sample = {
        email: "shopper@example.com", phone: "", firstName: "Sample", lastName: "Shopper",
        address1: "100 Demo Lane", address2: "", city: "Sample City", region: "CA",
        postalCode: "90210", country: "United States",
      };
      Object.entries(sample).forEach(([key, value]) => { form.elements.namedItem(key).value = value; });
      announce("Sample details filled in. Review the order when ready.");
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      perform(() => {
        const current = store.getCheckout();
        const changed = JSON.stringify(displayedItems) !== JSON.stringify(current.items);
        if (changed) {
          displayedItems = current.items;
          showStage(current.canCheckout);
          renderSummary(current.items);
          announce("Your cart changed. Check the updated order summary and continue when ready.", true);
          return;
        }
        store.saveCheckout(Object.fromEntries(new FormData(form)), displayedItems);
        window.location.assign("review.html");
      });
    });
  }

  function reviewPage() {
    const view = store.getCheckout();
    showStage(view.readyToPay);
    if (!view.readyToPay) return;
    renderSummary(view.items);
    renderItems(view.items);
    showAddress(view.details, find("[data-shipping-address]"));
  }

  function paymentPage() {
    const view = store.getCheckout();
    showStage(view.readyToPay);
    if (!view.readyToPay) return;
    renderSummary(view.items);
    const form = find("[data-payment-form]");
    form.addEventListener("submit", event => {
      event.preventDefault();
      perform(() => {
        const order = store.placeDemoOrder(new FormData(form).get("result"));
        if (order) {
          form.querySelector("button[type=submit]").disabled = true;
          window.location.replace("confirmation.html");
        } else {
          announce("Demo payment declined. Your items and delivery details are still here. Choose approval to retry.", true);
        }
      });
    });
  }

  function renderItems(items) {
    find("[data-review-items]").replaceChildren(...items.map(item => {
      const row = element("li", "", "commerce-line");
      const title = element("div", "", "commerce-line-title");
      const variant = product(item.product);
      title.append(element("h3", item.quantity + " × " + variant.label),
        element("strong", money(variant.cents * item.quantity)));
      row.append(title, element("p", lineDetails(item), "commerce-line-meta"));
      return row;
    }));
  }

  function orderPage() {
    const order = store.getOrder();
    showStage(Boolean(order));
    if (!order) return;
    find("[data-order-reference]").textContent = "Order " + order.reference;
    if (page === "confirmation") {
      renderItems(order.items);
      renderSummary(order.items, order.cents);
      showAddress(order.details, find("[data-shipping-address]"));
    }
  }

  function productPage() {
    const type = new URLSearchParams(window.location.search).get("type") === "cap" ? "Cap" : "T-shirt";
    const variants = Object.entries(catalog).filter(([, entry]) => entry.type === type);
    find(".commerce-product-photo").hidden = type === "Cap";
    find("[data-cap-sample]").hidden = type !== "Cap";
    find("[data-product-title]").textContent = "Customize a " + type;
    find("[data-product-description]").textContent = type === "Cap"
      ? "Choose a cap color. One Size."
      : "Choose your T-shirt color, then pick a size and cartoon style.";
    find("[data-product-price]").textContent = money(variants[0][1].cents);
    const form = find("[data-product-form]");
    const color = form.elements.namedItem("product");
    variants.forEach(([key, value]) => color.add(new Option(value.label, key)));
    form.addEventListener("submit", event => {
      event.preventDefault();
      const params = new URLSearchParams({product: color.value});
      window.location.assign("index.html?" + params + "#personalize");
    });
  }

  renderProgress();
  const handlers = {cart: cartPage, checkout: checkoutPage, review: reviewPage, payment: paymentPage,
    confirmation: orderPage, tracking: orderPage, account: orderPage, product: productPage};
  handlers[page]?.();
  if (["checkout", "review", "payment"].includes(page)) {
    window.addEventListener("pageshow", event => {
      if (event.persisted) window.location.reload();
    });
  }
})();
