# Backend Adapter Contract

The WordPress theme is frontend-only. Replace these adapters when the backend export is available; keep the UI models stable.

## Product catalog

`getProducts() -> { products: [{ id, name, type, colors[], sizes[], price, imageUrl }] }`

## Artwork generation

`generateArtwork({ photo, style, nickname }) -> { jobId, status }`

Poll `getArtwork(jobId) -> { status: "queued"|"processing"|"complete"|"failed", artworkUrl?, error? }`.

## Cart

`getCart() -> { items[], subtotal, currency }`

`upsertCartItem({ productId, color, size, style, nickname, artworkUrl, quantity })`

`removeCartItem(itemId)` and `updateCartQuantity(itemId, quantity)`.

## Checkout and payment

`createCheckout({ cartId, contact, shipping }) -> { checkoutId, totals, paymentOptions[] }`

`submitPayment({ checkoutId, provider, paymentToken }) -> { status, orderId?, redirectUrl?, error? }`.

The frontend must never receive or store raw card data or provider secrets.

## Orders and fulfillment

`getOrder(orderId) -> { orderId, status, items[], totals, shipping, tracking? }`

`getTracking(orderId) -> { status, carrier?, trackingNumber?, trackingUrl? }`.

Printify/Spreadshirt fulfillment and artwork delivery remain server-side operations.

## Events and email previews

The frontend emits semantic events only: `cart.updated`, `checkout.started`, `payment.completed`, `order.created`, `support.requested`.

Transactional email rendering consumes event payloads for order confirmation, payment retry, shipped, canceled, refund, and support-request messages.

## Compatibility rule

If a backend field is unavailable, render the documented staging state. Do not silently invent a new route, status, identifier, or provider response shape.

## WordPress hooks

The theme exposes `toonyfi_backend_{name}` filters for `products`, `artwork`, `cart`, `checkout`, `order`, and `tracking`. Backend plugins can return the documented model without editing templates. Lifecycle notifications are emitted through the `toonyfi_backend_event` action.
