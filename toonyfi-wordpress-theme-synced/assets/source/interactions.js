(() => {
  const state = { product: "Light Pink", style: "Caricature", qty: 1, uploaded: false, generated: false };
  const toast = (message) => {
    let node = document.querySelector(".wf-toast");
    if (!node) {
      node = document.createElement("div");
      node.className = "wf-toast";
      Object.assign(node.style, { position: "fixed", left: "50%", bottom: "18px", transform: "translateX(-50%)", background: "#07135b", color: "#fff", padding: "10px 14px", borderRadius: "999px", fontWeight: "800", zIndex: 20 });
      document.body.append(node);
    }
    node.textContent = message;
    clearTimeout(node._timer);
    node._timer = setTimeout(() => node.remove(), 1800);
  };
  const products = [...document.querySelectorAll(".product")].slice(0, 6);
  products.forEach((button) => button.addEventListener("click", () => {
    state.product = button.textContent.trim();
    products.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    toast(`${state.product} selected`);
  }));
  const styles = [...document.querySelectorAll(".card:nth-of-type(2) .product")];
  styles.forEach((button) => button.addEventListener("click", () => {
    state.style = button.textContent.trim();
    styles.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    toast(`${state.style} style selected`);
  }));
  const quantityButtons = [...document.querySelectorAll(".card:nth-of-type(3) .qty button")];
  const output = document.querySelector(".card:nth-of-type(3) output");
  quantityButtons[0]?.addEventListener("click", () => { state.qty = Math.max(1, state.qty - 1); output.textContent = state.qty; });
  quantityButtons[1]?.addEventListener("click", () => { state.qty += 1; output.textContent = state.qty; });
  const upload = document.querySelector(".upload");
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/jpeg,image/png,image/webp";
  fileInput.setAttribute("aria-label", "Upload a clear front-facing photo");
  fileInput.hidden = true;
  upload.after(fileInput);
  upload.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    if (!fileInput.files[0]) return;
    state.uploaded = true;
    upload.textContent = `Photo ready: ${fileInput.files[0].name}`;
    toast("Photo uploaded");
  });
  const makeButton = [...document.querySelectorAll(".btn")].find((button) => /Make my Cartoon/i.test(button.textContent));
  makeButton?.addEventListener("click", () => {
    if (!state.uploaded) return toast("Upload a photo first");
    makeButton.textContent = "Creating your cartoon…";
    setTimeout(() => { state.generated = true; makeButton.textContent = "Cartoon ready ✓"; toast("Preview generated"); }, 900);
  });
  const addButton = [...document.querySelectorAll(".btn")].find((button) => /Add to Cart/i.test(button.textContent));
  addButton?.addEventListener("click", () => toast(state.generated ? "Added to cart" : "Generate your cartoon first"));
})();
