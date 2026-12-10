(() => {
    const header = document.querySelector('.approved-header');
    const toggle = header.querySelector('.approved-menu-button');
    const menu = document.querySelector('#approved-mobile-menu');
    const language = document.querySelector('#language');

    function setMenu(open) {
        menu.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
    }

    toggle.addEventListener('click', () => setMenu(menu.hidden));
    document.addEventListener('click', (event) => {
        if (!header.contains(event.target) || event.target.closest('#approved-mobile-menu [data-route]')) {
            setMenu(false);
        }
        const action = event.target.closest('[data-approved-action]')?.dataset.approvedAction;
        if (action === 'cart') {
            document.querySelector('.tf-drawer').hidden = false;
        } else if (action === 'favorites') {
            document.querySelector('.footer-tools [data-favorite]').click();
        } else if (action === 'language') {
            document.querySelector('[data-language]').click();
        }
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !menu.hidden) {
            setMenu(false);
            toggle.focus();
        }
    });
    const syncLanguage = () => {
        document.querySelector('.approved-language').textContent =
            ['EN', 'ES', '中文', 'VI', 'FR'][language.selectedIndex] || 'EN';
    };
    language.addEventListener('change', syncLanguage);
    document.querySelector('#tfLangOptions').addEventListener('click', syncLanguage);
    syncLanguage();
})();

(() => {
    const menu = document.querySelector('.contact-mobile-render .cm-menu');
    if (!menu) return;
    document.addEventListener('click', event => {
        if (!menu.open) return;
        if (event.target === menu.querySelector('nav')) {
            menu.open = false;
            menu.querySelector('summary').focus();
        } else if (!menu.contains(event.target) || event.target.closest('a')) {
            menu.open = false;
        }
    });
    document.addEventListener('keydown', event => {
        if (menu.open && event.key === 'Escape') {
            menu.open = false;
            menu.querySelector('summary').focus();
        }
    });
})();

(() => {
    const contact = document.querySelector('#extraPages [data-screen="contact"]');
    const pages = document.querySelector('#extraPages');
    const mobileTint = document.createElement('meta');
    mobileTint.name = 'theme-color';
    mobileTint.media = '(max-width:650px)';
    mobileTint.content = '#83dcfd';
    function syncTint() {
        if (!pages.hidden && !contact.hidden) {
            if (!mobileTint.isConnected) document.head.append(mobileTint);
        } else {
            mobileTint.remove();
        }
    }
    const observer = new MutationObserver(syncTint);
    for (const element of [pages, contact]) {
        observer.observe(element, {attributes:true, attributeFilter:['hidden']});
    }
    syncTint();
})();
