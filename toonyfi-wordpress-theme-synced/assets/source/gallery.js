export function initGallery(gallery) {
  if (!gallery) return;
  const viewport = gallery.querySelector('.gallery-window');
  const track = gallery.querySelector('.gallery-track');
  const originals = [...track.children];
  const message = gallery.querySelector('[data-gallery-status]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const copies = () => originals.map((item) => {
    const copy = item.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    return copy;
  });

  track.prepend(...copies());
  track.append(...copies());
  const slides = [...track.children];
  const first = originals.length;
  let visible = false;
  let hovering = false;
  let playing = !motion.matches;
  let timer;
  let normalizeTimer;
  let resumeTimer;
  let interacting = false;
  let drag;
  let frame;

  const slideWidth = () => viewport.getBoundingClientRect().width;
  const clampIndex = (index) => Math.max(0, Math.min(slides.length - 1, index));
  const closestIndex = () => clampIndex(Math.round(viewport.scrollLeft / slideWidth()));
  function startSchedule() {
    clearTimeout(timer);
    if (frame === undefined && playing && visible && !hovering && !interacting && !document.hidden && document.activeElement !== viewport) {
      timer = setTimeout(() => goTo(closestIndex() + 1, { automatic: true }), 5800);
    }
  }
  function normalize() {
    const index = closestIndex();
    const actual = index % originals.length;
    gallery.dataset.index = actual;
    const left = (first + actual) * slideWidth();
    if (Math.abs(left - viewport.scrollLeft) > 1) viewport.scrollLeft = left;
    startSchedule();
  }
  function stopAnimation() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }
  function goTo(index, { announce = false, automatic = false } = {}) {
    index = clampIndex(index);
    stopAnimation();
    clearTimeout(timer);
    clearTimeout(normalizeTimer);
    if (announce) {
      const actual = index % originals.length;
      message.textContent = originals[actual].querySelector('img').alt + `, ${actual + 1} of ${originals.length}`;
    }
    const from = viewport.scrollLeft;
    const to = index * slideWidth();
    if (motion.matches || Math.abs(to - from) < 1) {
      viewport.scrollLeft = to;
      normalize();
      return;
    }
    const started = performance.now();
    const duration = automatic ? 1200 : 480;
    function move(now) {
      const progress = Math.min((now - started) / duration, 1);
      viewport.scrollLeft = from + (to - from) * (1 - Math.cos(Math.PI * progress)) / 2;
      if (progress < 1) frame = requestAnimationFrame(move);
      else { frame = undefined; normalize(); }
    }
    frame = requestAnimationFrame(move);
  }

  function temporarilyPause() {
    interacting = true;
    clearTimeout(resumeTimer);
    clearTimeout(timer);
    clearTimeout(normalizeTimer);
  }
  function resumeAfterInteraction() {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      interacting = false;
      normalize();
    }, 5500);
  }

  viewport.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') hovering = true;
    startSchedule();
  });
  viewport.addEventListener('pointerleave', () => { hovering = false; startSchedule(); });
  viewport.addEventListener('focus', startSchedule);
  viewport.addEventListener('blur', startSchedule);
  viewport.addEventListener('keydown', (event) => {
    if (event.key === ' ') {
      event.preventDefault();
      playing = !playing;
      message.textContent = playing ? 'Carousel autoplay enabled.' : 'Carousel paused.';
      startSchedule();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(closestIndex() + (event.key === 'ArrowRight' ? 1 : -1), { announce: true });
    }
  });
  viewport.addEventListener('dragstart', (event) => event.preventDefault());
  viewport.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    temporarilyPause();
    stopAnimation();
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, index: closestIndex(), delta: 0, moved: false };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const delta = drag.x - event.clientX;
    if (!drag.moved && (Math.abs(delta) < 8 || Math.abs(delta) < Math.abs(drag.y - event.clientY))) return;
    drag.moved = true;
    drag.delta = delta;
    viewport.dataset.dragging = '';
    const width = slideWidth();
    viewport.scrollLeft = drag.left + Math.max(-width, Math.min(width, delta));
  });
  const release = (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const step = event.type === 'pointerup' && Math.abs(drag.delta) >= Math.min(55, slideWidth() * .15) ? Math.sign(drag.delta) : 0;
    const index = drag.index;
    drag = null;
    delete viewport.dataset.dragging;
    goTo(index + step, { announce: step !== 0 });
    resumeAfterInteraction();
  };
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);
  viewport.addEventListener('scroll', () => {
    if (drag || frame !== undefined) return;
    clearTimeout(normalizeTimer);
    normalizeTimer = setTimeout(normalize, 180);
  }, { passive: true });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; startSchedule(); }, { threshold: .25 }).observe(gallery);
  new ResizeObserver(() => {
    stopAnimation();
    const index = first + Number(gallery.dataset.index ?? 0);
    viewport.scrollLeft = index * slideWidth();
    startSchedule();
  }).observe(viewport);
  document.addEventListener('visibilitychange', startSchedule);
  motion.addEventListener('change', ({ matches }) => {
    if (matches) {
      playing = false;
      stopAnimation();
      normalize();
    } else startSchedule();
  });
  gallery.dataset.index = 0;
  viewport.scrollLeft = first * slideWidth();
}
