/* =========================================================
   Amit Beauty Parlour — interaction engine
   Vanilla JS. No dependencies.
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var supportsIO = 'IntersectionObserver' in window;

  var vh = window.innerHeight;
  var vw = window.innerWidth;
  var ticking = false;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  var els = {
    header: $('#siteHeader'),
    progress: $('.progress span'),
    burger: $('#burger'),
    overlay: $('#siteNav'),
    rail: $('[data-rail]'),
    railTrack: $('.rail-track', $('[data-rail]') || document),
    railBar: $('[data-rail-bar]'),
    reviews: $('#reviews'),
    fab: $('.fab'),
    year: $('[data-year]')
  };

  /* -----------------------------------------------------
     Cache of animated elements
     ----------------------------------------------------- */
  var parallaxEls = reduceMotion ? [] : $$('[data-parallax]').map(function (el) {
    return { el: el, factor: parseFloat(el.getAttribute('data-parallax')) || 0.1 };
  });

  var drillEls = reduceMotion ? [] : $$('[data-drift]').map(function (el) {
    return { el: el, factor: parseFloat(el.getAttribute('data-drift')) || 0.1 };
  });

  /* -----------------------------------------------------
     Reveal on scroll
     ----------------------------------------------------- */
  function initReveals() {
    var items = $$('[data-reveal], [data-clip]');
    if (!items.length) return;

    items.forEach(function (el) {
      var d = el.getAttribute('data-delay');
      if (d) el.style.setProperty('--d', d);
    });

    if (!supportsIO || reduceMotion) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    items.forEach(function (el) { io.observe(el); });

    /* Failsafe: nothing stays invisible longer than it should. */
    window.setTimeout(function () {
      items.forEach(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('is-in');
      });
    }, 2600);
  }

  /* -----------------------------------------------------
     Counters
     ----------------------------------------------------- */
  function initCounters() {
    var nodes = $$('[data-count]');
    if (!nodes.length) return;

    function run(el) {
      var target = parseFloat(el.getAttribute('data-count'));
      var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduceMotion) { el.textContent = target.toFixed(dec) + suffix; return; }

      var start = null;
      var dur = 1400;
      function step(ts) {
        if (start === null) start = ts;
        var p = clamp((ts - start) / dur, 0, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * eased).toFixed(dec) + suffix;
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = target.toFixed(dec) + suffix;
      }
      requestAnimationFrame(step);
    }

    if (!supportsIO) { nodes.forEach(run); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    nodes.forEach(function (n) { io.observe(n); });
  }

  /* -----------------------------------------------------
     Header + progress + fab
     ----------------------------------------------------- */
  var lastY = window.pageYOffset;
  var navOpen = false;

  function updateChrome(y) {
    if (els.header) {
      els.header.classList.toggle('is-stuck', y > 30);
      var goingDown = y > lastY + 4;
      var goingUp = y < lastY - 4;
      if (!navOpen && y > vh * 0.85 && goingDown) els.header.classList.add('is-hidden');
      else if (goingUp || y < vh * 0.4) els.header.classList.remove('is-hidden');
    }
    if (els.progress) {
      var max = document.documentElement.scrollHeight - vh;
      els.progress.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max, 0, 1) : 0) + ')';
    }
    if (els.fab) els.fab.classList.toggle('on', y > vh * 0.7);
    lastY = y;
  }

  /* -----------------------------------------------------
     Mobile navigation — the part that must never stick
     ----------------------------------------------------- */
  function getFocusable() {
    if (!els.overlay) return [];
    return $$('a[href], button:not([disabled])', els.overlay).filter(function (el) {
      return el.offsetParent !== null;
    });
  }

  function openNav() {
    if (!els.overlay || !els.burger || navOpen) return;
    navOpen = true;
    els.overlay.classList.add('is-open');
    els.overlay.setAttribute('aria-hidden', 'false');
    els.burger.setAttribute('aria-expanded', 'true');
    els.burger.setAttribute('aria-label', 'Close menu');
    body.classList.add('nav-open');
    if (els.header) els.header.classList.remove('is-hidden');

    var first = getFocusable()[0];
    if (first) window.setTimeout(function () { first.focus({ preventScroll: true }); }, 220);
  }

  function closeNav(restoreFocus) {
    if (!els.overlay || !navOpen) return;
    navOpen = false;
    els.overlay.classList.remove('is-open');
    els.overlay.setAttribute('aria-hidden', 'true');
    els.burger.setAttribute('aria-expanded', 'false');
    els.burger.setAttribute('aria-label', 'Open menu');
    body.classList.remove('nav-open');

    if (restoreFocus !== false) {
      // Only steal focus back if the user was inside the menu.
      var active = document.activeElement;
      if (!active || els.overlay.contains(active) || active === body) {
        els.burger.focus({ preventScroll: true });
      }
    }
  }

  function initNav() {
    if (!els.burger || !els.overlay) return;

    els.burger.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (navOpen) closeNav(); else openNav();
    });

    // Backdrop / any element marked as a close target
    $$('[data-nav-close]', els.overlay).forEach(function (el) {
      el.addEventListener('click', function () { closeNav(); });
    });

    // Any navigation link closes the panel first
    $$('.nav-links a, .nav-foot a', els.overlay).forEach(function (link) {
      link.addEventListener('click', function () { closeNav(false); });
    });

    // Escape key
    document.addEventListener('keydown', function (e) {
      if (!navOpen) return;
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        closeNav();
        return;
      }
      if (e.key === 'Tab') {
        var f = getFocusable();
        if (!f.length) return;
        var first = f[0];
        var last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault(); first.focus();
        }
      }
    });

    // Resize past the breakpoint
    var resizeTimer;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        if (window.innerWidth > 1024 && navOpen) closeNav(false);
      }, 120);
    }, { passive: true });

    // Safety: if the viewport changes while open, keep the lock correct
    window.addEventListener('orientationchange', function () {
      if (navOpen) closeNav(false);
    });
  }

  /* -----------------------------------------------------
     Pinned horizontal services rail
     ----------------------------------------------------- */
  var railState = { enabled: false, distance: 0, top: 0, height: 0 };

  function sizeRail() {
    if (!els.rail || !els.railTrack) return;
    var enabled = window.innerWidth > 1024 && !reduceMotion;

    if (!enabled) {
      els.rail.style.height = '';
      els.railTrack.style.transform = '';
      railState.enabled = false;
      return;
    }

    els.rail.style.height = '';
    var trackWidth = els.railTrack.scrollWidth;
    var distance = Math.max(0, trackWidth - window.innerWidth);
    els.rail.style.height = (window.innerHeight + distance) + 'px';

    railState.enabled = distance > 40;
    railState.distance = distance;

    if (!railState.enabled) {
      els.rail.style.height = '';
      els.railTrack.style.transform = '';
    }
  }

  function updateRail() {
    if (!els.rail || !els.railTrack || !railState.enabled) return;
    var rect = els.rail.getBoundingClientRect();
    var span = els.rail.offsetHeight - vh;
    if (span <= 0) return;
    var p = clamp(-rect.top / span, 0, 1);
    els.railTrack.style.transform = 'translate3d(' + (-p * railState.distance) + 'px,0,0)';
    if (els.railBar) els.railBar.style.transform = 'scaleX(' + p + ')';
  }

  /* -----------------------------------------------------
     Frame update
     ----------------------------------------------------- */
  function update(y) {
    updateChrome(y);

    if (!reduceMotion) {
      // Parallax layers
      for (var i = 0; i < parallaxEls.length; i++) {
        var p = parallaxEls[i];
        var r = p.el.getBoundingClientRect();
        if (r.bottom < -300 || r.top > vh + 300) continue;
        var center = r.top + r.height / 2;
        var offset = (vh / 2 - center) * p.factor;
        p.el.style.transform = 'translate3d(0,' + offset.toFixed(2) + 'px,0)';
      }

      // Review columns drift at different speeds
      if (els.reviews && vw > 860) {
        var rr = els.reviews.getBoundingClientRect();
        if (rr.bottom > -200 && rr.top < vh + 200) {
          var rc = rr.top + rr.height / 2;
          for (var j = 0; j < drillEls.length; j++) {
            var d = drillEls[j];
            var off = (vh / 2 - rc) * d.factor;
            d.el.style.transform = 'translate3d(0,' + clamp(off, -110, 110).toFixed(2) + 'px,0)';
          }
        }
      }
    }

    updateRail();
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      update(window.pageYOffset || document.documentElement.scrollTop || 0);
      ticking = false;
    });
  }

  /* -----------------------------------------------------
     Cursor accent (pointer devices only)
     ----------------------------------------------------- */
  function initCursor() {
    var dot = $('.cursor-dot');
    if (!dot || reduceMotion || !window.matchMedia('(pointer: fine)').matches) return;

    var tx = 0, ty = 0, cx = 0, cy = 0, visible = false;

    document.addEventListener('mousemove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!visible) { visible = true; dot.classList.add('on'); cx = tx; cy = ty; }
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
      visible = false; dot.classList.remove('on');
    });

    (function loop() {
      cx += (tx - cx) * 0.16;
      cy += (ty - cy) * 0.16;
      dot.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) translate(-50%,-50%)';
      requestAnimationFrame(loop);
    })();
  }

  /* -----------------------------------------------------
     Boot
     ----------------------------------------------------- */
  function boot() {
    root.classList.add('anim-ready');

    if (els.year) els.year.textContent = new Date().getFullYear();

    initReveals();
    initCounters();
    initNav();
    initCursor();

    sizeRail();
    update(window.pageYOffset || 0);

    window.addEventListener('scroll', onScroll, { passive: true });

    var rTimer;
    window.addEventListener('resize', function () {
      window.clearTimeout(rTimer);
      rTimer = window.setTimeout(function () {
        vh = window.innerHeight;
        vw = window.innerWidth;
        sizeRail();
        update(window.pageYOffset || 0);
      }, 140);
    }, { passive: true });

    // Fonts/layout settling
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { sizeRail(); }).catch(function () {});
    }
    window.addEventListener('load', sizeRail);

    // Loader
    var loader = $('.loader');
    var revealed = false;
    function reveal() {
      if (revealed) return;
      revealed = true;
      root.classList.add('is-ready');
      if (loader) {
        loader.classList.add('is-done');
        window.setTimeout(function () {
          loader.style.display = 'none';
        }, 800);
      }
    }
    window.setTimeout(reveal, reduceMotion ? 80 : 1250);
    window.addEventListener('load', function () { window.setTimeout(reveal, 350); });

    // Safety net for the hero headline
    window.setTimeout(function () {
      root.classList.add('is-ready');
      if (loader) loader.classList.add('is-done');
    }, 3200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
