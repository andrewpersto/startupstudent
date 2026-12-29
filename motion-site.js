/* Site motion. Uses Motion (motion.dev, MIT) and NumberFlow (number-flow.barvian.me, MIT), both in /vendor.
   Skipped entirely when the visitor prefers reduced motion. */
(function () {
  if (!window.Motion) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var M = window.Motion, animate = M.animate, inView = M.inView, stagger = M.stagger, scroll = M.scroll, press = M.press;
  var spring = { type: 'spring', stiffness: 170, damping: 24, mass: 0.9 };
  var soft = { type: 'spring', stiffness: 120, damping: 22 };
  var phone = window.matchMedia('(max-width: 700px)').matches;
  var rise = phone ? 12 : 18;
  document.documentElement.classList.remove('mx-pending');

  /* 1. Hero headline: words rise one at a time (React Bits "split text" idea, done with Motion). */
  var h1 = document.querySelector('main h1');
  if (h1 && h1.getBoundingClientRect().top < window.innerHeight) {
    var label = h1.textContent.replace(/\s+/g, ' ').trim();
    var words = [];
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            var outer = document.createElement('span'); outer.className = 'mx-word';
            var inner = document.createElement('span'); inner.textContent = part; inner.setAttribute('aria-hidden', 'true');
            outer.appendChild(inner); frag.appendChild(outer); words.push(inner);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && !n.classList.contains('visually-hidden')) { split(n); }
      });
    })(h1);
    h1.setAttribute('aria-label', label);
    animate(words, { y: ['105%', '0%'] }, Object.assign({ delay: stagger(0.07, { startDelay: 0.1 }) }, spring));
  }
  var heroRest = document.querySelectorAll('.hero .lede, .hero .hero-actions, .hero .hero-meta');
  if (heroRest.length) animate(heroRest, { opacity: [0, 1], y: [14, 0] }, Object.assign({ delay: stagger(0.09, { startDelay: 0.55 }) }, soft));

  /* 2. Cover: settles in, then drifts and tilts slightly as the page scrolls. */
  var cover = document.querySelector('.hero-cover img');
  if (cover) {
    animate(cover, { opacity: [0, 1], y: [36, 0], rotate: [3, 0] }, Object.assign({ delay: 0.25 }, soft)).then(function () {
      /* On phones the cover sits above the headline, so it only drifts a little and stays level. */
      scroll(animate(cover, phone ? { y: [0, -18] } : { y: [0, -46], rotate: [0, -2.2] }, { ease: 'linear' }),
        { target: document.querySelector('.hero'), offset: ['start start', 'end start'] });
    });
  }

  /* 3. Sections: each heading and row rises as it comes into view.
     Each item is watched on its own, so long sections on a phone never wait on the whole section. */
  var batch = [], timer = null;
  function flush() {
    var els = batch.sort(function (x, y) { return x.getBoundingClientRect().top - y.getBoundingClientRect().top; });
    batch = []; timer = null;
    animate(els, { opacity: [0, 1], y: [rise, 0] }, Object.assign({ delay: stagger(phone ? 0.035 : 0.045) }, soft));
  }
  document.querySelectorAll('main .section').forEach(function (sec) {
    var items = sec.querySelectorAll('.h2, ol > li, ul > li, details, .signup, figure');
    Array.prototype.forEach.call(items, function (el) {
      if (el.closest('.editions')) return;
      var r = el.getBoundingClientRect();
      if (!r.width && !r.height) return; /* hidden for now (shown later by script.js): never touch it */
      if (r.top < window.innerHeight && r.bottom > 0) return; /* already on screen at load: leave it alone */
      el.style.opacity = 0;
      inView(el, function () { batch.push(el); if (!timer) timer = setTimeout(flush, 30); }, { margin: '0px 0px -8% 0px' });
    });
  });

  /* 4. Prices roll into place (NumberFlow). */
  document.querySelectorAll('.editions .p').forEach(function (p) {
    var value = parseFloat(p.textContent.replace(/[^0-9.]/g, ''));
    if (!value || !customElements.get('number-flow')) return;
    var nf = document.createElement('number-flow');
    nf.format = { style: 'currency', currency: 'USD' };
    nf.setAttribute('aria-label', p.textContent);
    nf.update(0);
    p.textContent = ''; p.appendChild(nf);
    inView(p, function () { setTimeout(function () { nf.update(value); }, 250); }, { amount: 1 });
  });

  /* 5. Buttons: a small spring when pressed. */
  press('.btn, .top-link', function (el) {
    animate(el, { scale: 0.96 }, { type: 'spring', stiffness: 500, damping: 30 });
    return function () { animate(el, { scale: 1 }, { type: 'spring', stiffness: 400, damping: 18 }); };
  });
})();
