<?php
$slug = get_post_field('post_name', get_queried_object_id());
$map = array(
  'cart'=>'cart','contact'=>'contact','faq'=>'faqs','faqs'=>'faqs','privacy'=>'privacy',
  'terms'=>'terms','legal'=>'legal','custom-artwork'=>'custom-artwork','payments'=>'payments',
  'shipping-returns'=>'shipping-returns','order-confirmation'=>'confirmation',
  'order-tracking'=>'tracking','review-order'=>'review','emails'=>'email-templates',
);
$name = $map[$slug] ?? sanitize_file_name($slug);
$source_file = get_template_directory() . '/assets/source/' . $name . '.html';
$legacy_file = get_template_directory() . '/legacy-pages/' . $name . '.html';
// Prefer the approved source bundle; use the packaged legacy route only when
// that route has no source-preserving page yet. This keeps routing complete
// without altering any existing source artwork or layout.
$file = is_readable($source_file) ? $source_file : $legacy_file;
$html = is_readable($file) ? file_get_contents($file) : '';
$asset_base = get_template_directory_uri() . '/assets/source';
$rewrite = static function($value) use ($asset_base) { return preg_replace('/(["\'(=])\/assets\//', '$1' . $asset_base . '/', $value); };
$head = ''; $body = $html;
if (preg_match('/<head[^>]*>(.*?)<\/head>/is', $html, $m)) $head = $rewrite($m[1]);
if (preg_match('/<body[^>]*>(.*?)<\/body>/is', $html, $m)) $body = $rewrite($m[1]);
?><!doctype html><html <?php language_attributes(); ?>><head><meta charset="<?php bloginfo('charset'); ?>"><meta name="viewport" content="width=device-width, initial-scale=1"><?php echo $head; wp_head(); ?></head><body <?php body_class('toonyfi-source-preserving'); ?>><?php echo $body; wp_footer(); ?></body></html>
