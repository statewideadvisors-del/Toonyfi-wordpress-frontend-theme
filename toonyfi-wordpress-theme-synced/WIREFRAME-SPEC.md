# Toonyfi Frontend Wireframe Specification

## Shared shell

- 42px review toolbar on desktop; horizontally scrollable compact toolbar on mobile.
- Centered header shell with logo, primary navigation, social/share actions, and cart.
- 1165px content maximum at desktop with 24px gutters and 14px mobile gutters.
- Shared footer with logo, navigation, legal links, cookie settings, and payment artwork.
- Pale blue-to-white background, navy typography, rounded white cards, blue primary actions, and yellow accent strokes.

## Route map

| Route | Layout | Required states | Integration boundary |
|---|---|---|---|
| `/` | Hero, gallery, three-step personalization studio | selected, upload, generating, success, validation error | product catalog and artwork generation |
| `/cart/` | Items panel beside order summary | empty, populated, quantity update, remove | cart read/write |
| `/checkout/` | Contact/shipping form beside summary | default, invalid, submitting, saved | checkout details |
| `/checkout/review/` | Review items and shipping beside total | editable, confirmed | order draft |
| `/checkout/payment/` | Payment panel beside summary | approved, declined, processing | Stripe, PayPal, Apple Pay, Google Pay |
| `/order-confirmation/` | Success heading, order details, summary | success, unavailable order | order result |
| `/track-order/` | Centered tracking card | found, pending, unavailable | fulfillment tracking |
| `/faqs/` | Three-column desktop accordion, single-column mobile | collapsed, expanded | content-managed FAQ |
| `/contact/` | Message form beside support card | empty, invalid, prepared, success | support request event |
| `/legal/` | Two-column policy-card grid | hover, focus | static legal content |
| `/legal/privacy/` | Heading and information cards | default, cookie settings open | privacy preferences |
| `/email-templates/` | Six preview cards in two columns | hover, focus | static preview index |
| `/email-templates/{type}/` | Email metadata and rendered message | default, return to index | event payload preview |

## Responsive wireframe rules

- 390px: one-column layouts, compact navigation, full-width controls, drawer-style cart.
- 768px: two-column cards where readable; preserve comfortable line lengths.
- 1440px: reference desktop composition and three-column studio.
- 1920px and above: keep content capped while expanding the outer background.
- Landscape mobile: reduce vertical gaps without shrinking controls below touch size.

## Component-state matrix

Interactive components must define default, hover, focus-visible, selected, disabled, loading, success, error, empty, and reduced-motion states where applicable.

## Acceptance gates

- Every route resolves without console errors.
- Every form has visible validation and keyboard navigation.
- Cart state remains consistent across drawer, cart, checkout, and review.
- Backend-dependent operations use explicit adapters and never expose secrets.
- Layout remains usable at all reference widths and at 200% browser zoom.
