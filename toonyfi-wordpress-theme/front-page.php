<?php
$source = get_template_directory() . '/assets/source/home.html';
$html = is_readable($source) ? file_get_contents($source) : '';
$asset_base = get_template_directory_uri() . '/assets/source';
$rewrite = static function($value) use ($asset_base) {
  return preg_replace('/(["\'(=])\/assets\//', '$1' . $asset_base . '/', $value);
};
$head = '';
$body = $html;
if (preg_match('/<head[^>]*>(.*?)<\/head>/is', $html, $m)) $head = $rewrite($m[1]);
if (preg_match('/<body[^>]*>(.*?)<\/body>/is', $html, $m)) $body = $rewrite($m[1]);
?><!doctype html><html <?php language_attributes(); ?>><head><meta charset="<?php bloginfo('charset'); ?>"><meta name="viewport" content="width=device-width, initial-scale=1"><?php echo $head; wp_head(); ?></head><body <?php body_class('toonyfi-source-preserving'); ?>><?php echo $body; wp_footer(); ?></body></html>
