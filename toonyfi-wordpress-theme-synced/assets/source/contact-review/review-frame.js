const frame = document.querySelector('iframe');
const controls = document.querySelectorAll('[data-width]');
for (const button of controls) {
    button.addEventListener('click', () => {
        for (const other of controls) other.setAttribute('aria-pressed',String(other === button));
        frame.style.width = button.dataset.width === 'auto' ? '100%' : button.dataset.width + 'px';
    });
}
function styleContact() {
    const doc = frame.contentDocument;
    if (!doc || !doc.querySelector('.approved-contact') || doc.querySelector('#contact-review-style')) return;
    const link = doc.createElement('link');
    link.id = 'contact-review-style';
    link.rel = 'stylesheet';
    link.href = new URL('contact-art.css', location.href).href;
    doc.head.append(link);
    const article = doc.querySelector('[data-screen="contact"]');
    if (article.hidden && new URL(doc.URL).searchParams.get('page') === 'contact') {
        frame.contentWindow.tfPreviewRoutes?.openExtra('contact');
    }
}
frame.addEventListener('load',styleContact);
if (frame.contentDocument?.readyState === 'complete') styleContact();
