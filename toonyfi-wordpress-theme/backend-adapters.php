<?php
if (!defined('ABSPATH')) exit;

/**
 * Stable frontend integration points. A backend plugin can replace these via
 * WordPress filters without changing templates or client-side state models.
 */
function toonyfi_backend_adapter($name, $payload = array()) {
  $defaults = array(
    'products' => array('products' => array()),
    'artwork' => array('status' => 'unavailable'),
    'cart' => array('items' => array(), 'subtotal' => 0, 'currency' => 'USD'),
    'checkout' => array('status' => 'unavailable'),
    'order' => array('status' => 'unavailable'),
    'tracking' => array('status' => 'unavailable'),
  );
  $value = array_key_exists($name, $defaults) ? $defaults[$name] : array();
  return apply_filters('toonyfi_backend_' . sanitize_key($name), $value, $payload);
}

function toonyfi_backend_event($event, $payload = array()) {
  do_action('toonyfi_backend_event', sanitize_key($event), $payload);
}
