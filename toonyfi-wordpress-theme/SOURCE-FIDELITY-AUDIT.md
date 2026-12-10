# Source Fidelity Audit

## Implemented in this batch

- Preserved original HTML documents for homepage, cart, checkout, contact, FAQ, legal, privacy, terms, custom artwork, payments, and shipping/returns.
- Preserved original CSS and native ES-module JavaScript files.
- Downloaded all referenced staging assets and verified there are no unresolved `/assets/` references in the preserved bundle.
- Added WordPress route mapping for the preserved page documents.
- Kept PHP limited to document wrapping, asset-path rewriting, and WordPress lifecycle hooks.

## Remaining parity risks

- WordPress plugins may inject CSS, scripts, or markup; those must be disabled or isolated during final QA.
- Backend adapters still return staging/unavailable states until the backend export is supplied.
- WordPress permalink settings must match the mapped slugs.
- Server caching, compression, CSP, and font loading must be configured to match the staging runtime.
- Authentication, payment, fulfillment, and email delivery remain backend responsibilities.

## Acceptance test

Compare each preserved WordPress route to its staging counterpart at 390px, 768px, 1440px, 1920px, and ultra-wide widths. Require matching DOM regions, computed styles, asset dimensions, interaction states, and console output before declaring parity complete.
