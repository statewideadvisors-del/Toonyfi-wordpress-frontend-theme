<?php
if (!defined('ABSPATH')) exit;
require_once get_template_directory() . '/backend-adapters.php';

function toonyfi_setup() {
  add_theme_support('title-tag');
  add_theme_support('post-thumbnails');
  add_theme_support('html5', array('search-form','comment-form','comment-list','gallery','caption','style','script'));
  register_nav_menus(array('primary' => __('Primary Menu', 'toonyfi'), 'footer' => __('Footer Menu', 'toonyfi')));
}
add_action('after_setup_theme', 'toonyfi_setup');

function toonyfi_assets() {
  // Source-preserving templates include their own exact CSS/ES modules. Do not
  // enqueue the theme's fallback bundle on those pages: duplicate handlers
  // otherwise compete for the same cart, drawer, and form controls.
  if (is_front_page() || is_page()) return;
  $v = wp_get_theme()->get('Version');
  wp_enqueue_style('toonyfi-main', get_template_directory_uri() . '/style.css', array(), $v);
  wp_enqueue_style('toonyfi-hero', get_template_directory_uri() . '/home-hero.css', array('toonyfi-main'), $v);
  wp_enqueue_style('toonyfi-commerce', get_template_directory_uri() . '/commerce.css', array('toonyfi-main'), $v);
  wp_enqueue_script('toonyfi-store', get_template_directory_uri() . '/commerce-store.js', array(), $v, true);
  wp_enqueue_script('toonyfi-home', get_template_directory_uri() . '/home-builder.js', array('toonyfi-store'), $v, true);
  wp_localize_script('toonyfi-store', 'toonyfiConfig', array('ajaxUrl' => admin_url('admin-ajax.php'), 'nonce' => wp_create_nonce('toonyfi')));
}
add_action('wp_enqueue_scripts', 'toonyfi_assets');

function toonyfi_fallback_menu($location = 'primary') {
  $items = $location === 'footer' ? array('Legal' => '#policies', 'Privacy Policy' => '#policies', 'Terms of Service' => '#policies', 'Contact' => '#contact', 'FAQ' => '#faq') : array('Home' => home_url('/'), 'Contact' => home_url('/contact/'), 'FAQs' => home_url('/faq/'));
  echo '<ul class="menu">'; foreach ($items as $label => $url) echo '<li><a href="' . esc_url($url) . '">' . esc_html($label) . '</a></li>'; echo '</ul>';
}

function toonyfi_page_template($template) {
  if (is_page()) {
    $slug = get_post_field('post_name', get_queried_object_id());
    $known = array('contact','faq','faqs','cart','checkout','confirmation','tracking','order-confirmation','order-tracking','privacy','terms','product','shop','account','payment','review','review-order','email-templates','emails','site-pages','legal','custom-artwork','payments','shipping-returns');
    if (in_array($slug, $known, true)) return get_template_directory() . '/page-commerce.php';
  }
  return $template;
}
add_filter('template_include', 'toonyfi_page_template');
