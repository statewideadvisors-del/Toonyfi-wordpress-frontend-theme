const pageMenu = document.querySelector('#page');
const device = document.querySelector('#device');
const state = document.querySelector('#state');
const frame = document.querySelector('#wireframe');
function show() {
  const [w, h] = device.value.split('x');
  const url = new URL(pageMenu.value, location.origin);
  url.searchParams.set('wireframe', '1');
  if (state.value) url.searchParams.set('state', state.value);
  frame.width = w;
  frame.height = h;
  frame.src = url.href;
  document.querySelector('#dimensions').textContent = `${w} × ${h} CSS pixels · Scroll the canvas to inspect the full page.`;
}
for (const menu of [pageMenu, device, state]) menu.addEventListener('change', show);
show();
