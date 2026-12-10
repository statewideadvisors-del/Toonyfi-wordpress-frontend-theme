(function (global) {
  "use strict";

  const CART_KEY = "toonyfi-cart-v2";
  const LEGACY_CART_KEY = "toonyfi-cart";
  const SESSION_KEY = "toonyfi-checkout-v1";
  const shirtSizes = Object.freeze(["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"]);
  const capSizes = Object.freeze(["One Size"]);
  const styles = Object.freeze(["Caricature", "Bobble Head"]);
  const catalog = Object.freeze({
    "Light Pink": variant("T-shirt", "Light Pink", 2999, shirtSizes, "#f89bb8", "#e76d93"),
    "Light Blue": variant("T-shirt", "Light Blue", 2999, shirtSizes, "#8dd8f4", "#4b9fe8"),
    "Mint Green": variant("T-shirt", "Mint Green", 2999, shirtSizes, "#a5e7c2", "#53b98b"),
    Navy: variant("T-shirt", "Navy", 2999, shirtSizes, "#49679d", "#182e67"),
    Charcoal: variant("T-shirt", "Charcoal", 2999, shirtSizes, "#6f7783", "#343b48"),
    Coral: variant("T-shirt", "Coral", 2999, shirtSizes, "#ff9b86", "#e46155"),
    "Stone Cap": variant("Cap", "Stone", 2499, capSizes, "#ded2bb", "#a18e70"),
    "Charcoal Cap": variant("Cap", "Charcoal", 2499, capSizes, "#78808a", "#323943"),
  });

  function variant(type, color, cents, sizes, light, dark) {
    return Object.freeze({type, label: color + " " + type, cents, sizes, light, dark});
  }

  function product(key) {
    return Object.hasOwn(catalog, key) ? catalog[key] : null;
  }

  function read(storage, key) {
    try {
      return JSON.parse(storage.getItem(key));
    } catch {
      return null;
    }
  }

  function write(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      throw new Error("This browser could not save the staging session. Check that site storage is available.");
    }
  }

  function text(value, length) {
    return typeof value === "string" ? value.trim().slice(0, length) : "";
  }

  function lineItem(value, id, legacy = false) {
    const item = product(value?.product);
    if (!item || !styles.includes(value.style) || !Number.isInteger(value.quantity)
        || value.quantity < 1 || value.quantity > 10) return null;
    const size = item.sizes.includes(value.size) ? value.size : (item.type === "Cap" ? "One Size" : "");
    if (!size && !legacy) return null;
    return {id, product: value.product, style: value.style, size, quantity: value.quantity, nickname: text(value.nickname, 24)};
  }

  function details(value) {
    const fields = {
      email: 254, phone: 40, firstName: 60, lastName: 60, address1: 120, address2: 120,
      city: 80, region: 80, postalCode: 24, country: 80,
    };
    const result = Object.fromEntries(Object.entries(fields).map(([key, max]) => [key, text(value?.[key], max)]));
    return result.email.includes("@") && ["firstName", "lastName", "address1", "city", "region", "postalCode", "country"].every(key => result[key])
      ? result : null;
  }

  function totals(items) {
    return items.reduce((result, item) => ({
      count: result.count + item.quantity,
      cents: result.cents + product(item.product).cents * item.quantity,
    }), {count: 0, cents: 0});
  }

  function money(cents) {
    return new Intl.NumberFormat("en-US", {style: "currency", currency: "USD"}).format(cents / 100);
  }

  // This is the staging adapter. The UI calls these operations rather than storage or provider URLs.
  function createStore(local, session, newId = () => global.crypto.randomUUID()) {
    function getCart() {
      const saved = read(local, CART_KEY);
      if (Array.isArray(saved)) {
        return saved.flatMap(value => {
          const id = text(value?.id, 90);
          const item = id && lineItem(value, id, true);
          return item ? [item] : [];
        });
      }
      const legacy = lineItem(read(local, LEGACY_CART_KEY), "legacy", true);
      return legacy ? [legacy] : [];
    }

    function addItem(value) {
      const item = lineItem(value, newId());
      if (!item) throw new Error("Choose a product, size, and cartoon style before adding it.");
      const items = [...getCart(), item];
      write(local, CART_KEY, items);
      return items;
    }

    function updateItem(id, changes) {
      const items = getCart().map(item => {
        if (item.id !== id) return item;
        const next = lineItem({...item, ...changes}, id);
        if (!next) throw new Error("Choose a valid size and quantity.");
        return next;
      });
      write(local, CART_KEY, items);
      return items;
    }

    function removeItem(id) {
      const items = getCart().filter(item => item.id !== id);
      write(local, CART_KEY, items);
      return items;
    }

    function duplicateItem(id) {
      const item = getCart().find(item => item.id === id);
      return item ? addItem(item) : getCart();
    }

    function getCheckout() {
      const state = read(session, SESSION_KEY) || {};
      const items = getCart();
      const canCheckout = items.length > 0 && items.every(item => item.size);
      const savedDetails = details(state.draft?.details);
      const readyToPay = Boolean(canCheckout && savedDetails && state.draft.cart === JSON.stringify(items));
      return {items, canCheckout, details: savedDetails, readyToPay};
    }

    function saveCheckout(value, displayedItems) {
      const checkout = getCheckout();
      const form = details(value);
      if (!checkout.canCheckout || !form) throw new Error("Add a complete item and fill in the required delivery details.");
      if (displayedItems && JSON.stringify(displayedItems) !== JSON.stringify(checkout.items)) {
        throw new Error("Your cart changed in another tab. Review the current items before continuing.");
      }
      const state = read(session, SESSION_KEY) || {};
      write(session, SESSION_KEY, {...state, draft: {details: form, cart: JSON.stringify(checkout.items)}});
    }

    function placeDemoOrder(result) {
      const checkout = getCheckout();
      if (!checkout.readyToPay) throw new Error("The cart or delivery details changed. Review them before payment.");
      if (result === "decline") return null;
      if (result !== "approve") throw new Error("Choose a demo payment result.");
      const state = read(session, SESSION_KEY) || {};
      const order = {
        reference: "DEMO-" + newId().slice(0, 8).toUpperCase(),
        items: checkout.items,
        details: checkout.details,
        cents: totals(checkout.items).cents,
      };
      write(session, SESSION_KEY, {order});
      try {
        write(local, CART_KEY, []);
      } catch (error) {
        write(session, SESSION_KEY, state);
        throw error;
      }
      return order;
    }

    function getOrder() {
      const order = read(session, SESSION_KEY)?.order;
      if (!order || !text(order.reference, 40) || !details(order.details) || !Array.isArray(order.items)) return null;
      const items = order.items.map(item => lineItem(item, text(item?.id, 90)));
      if (!items.length || items.some(item => !item)) return null;
      return {...order, items};
    }

    return {getCart, addItem, updateItem, removeItem, duplicateItem, getCheckout, saveCheckout, placeDemoOrder, getOrder};
  }

  const api = {createStore, catalog, product, styles, totals, money};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.Toonyfi = {...api, store: createStore(global.localStorage, global.sessionStorage)};
})(globalThis);
