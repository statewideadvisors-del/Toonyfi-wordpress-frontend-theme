# Staging parity contract

The embedded `assets/source/home.html` and its companion assets are exported from the approved Toonyfi responsive staging build. `front-page.php` renders that source through WordPress and rewrites `/assets/` references to the theme asset path.

Parity target includes the visible layout, responsive breakpoints, navigation, drawer/cart behavior, carousel behavior, forms, loading and error states, and page routing represented by the staging export. Production adapters remain responsible for server-side uploads, cartoon generation, orders, payments, email delivery, and persistence.

Before activation, verify the WordPress installation has the required adapter/plugin connections and that the site's permalink structure is enabled.
