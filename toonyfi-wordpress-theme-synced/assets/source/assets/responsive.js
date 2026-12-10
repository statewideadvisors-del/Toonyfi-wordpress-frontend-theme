(() => {
    const drawer = document.querySelector('.tf-drawer');
    const close = drawer?.querySelector('button[data-action="close-cart"]');
    const initialized = Symbol.for('toonyfi.responsive.drawer');
    if (!close || drawer[initialized]) return;

    drawer[initialized] = true;
    drawer.setAttribute('role', 'dialog');
    let opener = null;
    let wasHidden = drawer.hidden;
    new MutationObserver(() => {
        if (drawer.hidden === wasHidden || document.documentElement.classList.contains('tfe-design')) return;
        wasHidden = drawer.hidden;
        if (wasHidden) {
            if (opener?.isConnected && opener.getClientRects().length) opener.focus({preventScroll: true});
            opener = null;
        } else {
            const active = document.activeElement;
            opener = drawer.contains(active) ? null : active;
            drawer.scrollTop = 0;
            close.focus({preventScroll: true});
        }
    }).observe(drawer, {attributes: true, attributeFilter: ['hidden']});
})();
