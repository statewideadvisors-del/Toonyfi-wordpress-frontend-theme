# Toonyfi Commerce WordPress Theme

Install the `toonyfi-wordpress-theme.zip` from **Appearance → Themes → Add New → Upload Theme**.

After activation, set a static front page under **Settings → Reading** and assign Primary/Footer menus under **Appearance → Menus**. Create pages with slugs matching the commerce routes (`contact`, `faq`, `cart`, `checkout`, `confirmation`, `tracking`, `privacy`, `terms`, `product`, `shop`, `account`, `payment`, `review`, `email-templates`, `site-pages`) to expose the supplied staging page templates.

The theme is frontend-only. `commerce-store.js` remains the staging state layer; replace its clearly isolated integration hooks with the backend export when available. No payment, OpenAI, fulfillment, or email provider secrets are included.
