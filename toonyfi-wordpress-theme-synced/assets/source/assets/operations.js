// Browser-local preview operations. The QA runner substitutes this module on loopback.
export function run(operation, input, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const finish = () => {
      signal.removeEventListener('abort', abort);
      if (operation === 'artwork') resolve({ artworkId: crypto.randomUUID(), previewStyle: input.style });
      else if (operation === 'placement') resolve({ placementId: crypto.randomUUID() });
      else if (operation === 'quote') resolve({ quoteId: crypto.randomUUID(), available: true, subtotalCents: input.subtotalCents, shippingCents: null, taxCents: null, discountCents: 0, totalCents: input.subtotalCents });
      else if (operation === 'payment') resolve({ status: input.outcome });
      else reject(new Error('Unknown storefront operation'));
    };
    const timer = setTimeout(finish, operation === 'artwork' || operation === 'payment' ? 450 : 80);
    function abort() { clearTimeout(timer); reject(signal.reason); }
    signal.addEventListener('abort', abort, { once: true });
  });
}
