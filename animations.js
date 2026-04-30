/* ================================================
   ASHFORD SALES — animations.js
   All animation library initialization and logic.
   Runs AFTER script.js (loaded last in body).

   Init order (matches script load order):
     1. Locomotive Scroll  — smooth momentum scroll
     2. GSAP + ScrollTrigger — synced to Locomotive
     3. AOS               — simple scroll reveals
     4. Splitting.js      — text split animations
     5. Lottie            — vector animation helpers
     6. Three.js          — 3D / particle helpers
   ================================================ */

(function () {
  'use strict';

  /* ── Theme tokens — reads live from data-theme attribute ── */
  const THEMES = {
    light: {
      bg:         '#F4F7FB',
      bgAlt:      '#FFFFFF',
      slate:      '#C8D3E0',
      accent:     '#1A8C8A',
      white:      '#0B132B',
      textSec:    '#3A506B',
      glow:       'rgba(26,140,138,0.12)',
      glowStrong: 'rgba(26,140,138,0.25)',
      bgHex:      0xF4F7FB,
      particleHex:0x1A8C8A,
    },
    dark: {
      bg:         '#0B132B',
      bgAlt:      '#1C2541',
      slate:      '#3A506B',
      accent:     '#5BC0BE',
      white:      '#FFFFFF',
      textSec:    '#B8C8D8',
      glow:       'rgba(91,192,190,0.15)',
      glowStrong: 'rgba(91,192,190,0.30)',
      bgHex:      0x0B132B,
      particleHex:0x5BC0BE,
    },
  };

  function isDarkTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  /* Returns current theme tokens — call this at event time, not at init time */
  function THEME() {
    return isDarkTheme() ? THEMES.dark : THEMES.light;
  }

  /* ===============================================
     PAGE LOADER SEQUENCE
     Plays once on fresh page load.
     Sequence: logo fade-in → progress bar → logo
     fade-out → clip-path wipe upward → display:none.
     Body overflow:hidden during loader, auto after.

     Skip on back-button navigation (performance
     entry type = 'back_forward') so the loader
     doesn't replay when the user hits back.
  =============================================== */
  (function runLoader() {
    const loader    = document.getElementById('page-loader');
    const overlay   = document.getElementById('page-transition');

    // ── Fix 1: internal navigation arrived — skip loader, exit the transition overlay ──
    if (sessionStorage.getItem('transitioning') === 'true') {
      sessionStorage.removeItem('transitioning');

      // Hide loader immediately — no intro sequence
      if (loader) loader.style.display = 'none';

      // Teal overlay is already covering the screen (set by the departing page).
      // Animate it sliding upward off the new page to reveal content.
      if (overlay && typeof gsap !== 'undefined') {
        gsap.set(overlay, { clipPath: 'inset(0 0 0 0)', pointerEvents: 'none' });
        gsap.to(overlay, {
          clipPath: 'inset(0 0 100% 0)',
          duration: 0.6,
          ease: 'power3.inOut',
          delay: 0.05,
        });
      }
      return;
    }

    // ── Skip if navigated via browser back/forward ──
    const navType = performance && performance.getEntriesByType &&
      performance.getEntriesByType('navigation')[0];
    if (navType && navType.type === 'back_forward') {
      if (loader) loader.style.display = 'none';
      return;
    }

    const logoEl    = loader ? loader.querySelector('.loader__logo') : null;
    const fillEl    = document.getElementById('loaderFill');

    if (!loader || !logoEl || !fillEl || typeof gsap === 'undefined') {
      if (loader) loader.style.display = 'none';
      return;
    }

    // Lock scroll while loader is active
    document.body.style.overflow = 'hidden';

    const tl = gsap.timeline({
      onComplete: function () {
        loader.style.display = 'none';
        document.body.style.overflow = '';
      }
    });

    tl
      // 1. Logo fades in and rises
      .to(logoEl, {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: 'power2.out',
      })
      // 2. Progress bar fills across
      .to(fillEl, {
        width: '100%',
        duration: 1.2,
        ease: 'power1.inOut',
      }, '+=0.05')
      // 3. Logo fades out
      .to(logoEl, {
        opacity: 0,
        duration: 0.3,
        ease: 'power1.in',
      }, '+=0.1')
      // 4. Loader wipes upward revealing the site
      .to(loader, {
        clipPath: 'inset(0 0 100% 0)',
        duration: 0.8,
        ease: 'power3.inOut',
      }, '+=0.05');
  })();

  /* -----------------------------------------------
     GUARD — wait for DOM ready
  ----------------------------------------------- */
  document.addEventListener('DOMContentLoaded', function () {

    /* =============================================
       1. LOCOMOTIVE SCROLL
       Smooth momentum scrolling on the entire page.
       data-scroll-container must wrap all content.
    ============================================= */
    const scrollContainer = document.getElementById('scroll-container');

    /** @type {LocomotiveScroll|null} */
    let locoScroll = null;

    if (scrollContainer && typeof LocomotiveScroll !== 'undefined') {
      locoScroll = new LocomotiveScroll({
        el: scrollContainer,        // The scroll container element
        smooth: true,               // Enable smooth scrolling
        multiplier: 0.85,           // Scroll speed multiplier (lower = smoother)
        lerp: 0.09,                 // Linear interpolation factor (0–1, lower = smoother)
        smartphone: { smooth: false }, // Disable on mobile (performance)
        tablet:     { smooth: false }, // Disable on tablet (performance)
        reloadOnContextChange: true,
      });

      // Expose globally so script.js anchor clicks can use it
      window.locomotiveScroll = locoScroll;

      // Keep nav scrolled-state in sync with Locomotive's virtual scroll position
      locoScroll.on('scroll', function (instance) {
        if (window.ashfordNav && window.ashfordNav.onScroll) {
          window.ashfordNav.onScroll(instance.scroll.y);
        }

        // ── Canvas parallax — particles drift opposite to scroll direction ──
        // Moving the Three.js particles group rather than the DOM canvas element
        if (window._heroParticles && typeof gsap !== 'undefined') {
          window._heroParticles.position.y = instance.scroll.y * 0.0018;
        }
      });

      console.log('[Ashford] Locomotive Scroll initialized.');
    } else {
      if (!scrollContainer) console.warn('[Ashford] #scroll-container not found — Locomotive Scroll skipped.');
      if (typeof LocomotiveScroll === 'undefined') console.warn('[Ashford] LocomotiveScroll not loaded.');
    }


    /* =============================================
       2. GSAP + SCROLL TRIGGER
       Register ScrollTrigger, then proxy it through
       Locomotive so both stay in sync.
    ============================================= */
    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {

      // Register the plugin
      gsap.registerPlugin(ScrollTrigger);

      if (locoScroll) {
        // --- Sync Locomotive Scroll with ScrollTrigger ---
        // ScrollTrigger listens to Locomotive's virtual scroll position
        locoScroll.on('scroll', ScrollTrigger.update);

        // Override ScrollTrigger's default scroller behaviour
        ScrollTrigger.scrollerProxy(scrollContainer, {
          scrollTop(value) {
            if (arguments.length) {
              locoScroll.scrollTo(value, 0, 0);
            }
            return locoScroll.scroll.instance.scroll.y;
          },
          getBoundingClientRect() {
            return {
              top: 0,
              left: 0,
              width: window.innerWidth,
              height: window.innerHeight,
            };
          },
          // ScrollTrigger needs to know if the scroller uses fixed position
          pinType: scrollContainer.style.transform ? 'transform' : 'fixed',
        });

        // After each ScrollTrigger refresh, update Locomotive
        ScrollTrigger.addEventListener('refresh', function () {
          locoScroll.update();
        });
      }

      // Final refresh so all triggers calculate correct positions
      ScrollTrigger.refresh();

      console.log('[Ashford] GSAP + ScrollTrigger initialized.');

      /* -------------------------------------------
         GSAP DEFAULT SETTINGS
         Ease and duration defaults for all tweens.
      ------------------------------------------- */
      gsap.defaults({
        ease: 'power3.out',
        duration: 0.8,
      });

      /* -------------------------------------------
         GSAP ANIMATIONS
         Add your scroll-triggered animations below.
         Use scroller: scrollContainer when Locomotive
         is active.

         Example structure:
         gsap.from('.hero__heading', {
           scrollTrigger: {
             trigger: '.hero__heading',
             scroller: scrollContainer,
             start: 'top 85%',
           },
           y: 40,
           opacity: 0,
         });
      ------------------------------------------- */

      // Hero animations are defined after Splitting runs (section 4 below),
      // because .char elements don't exist until Splitting processes the DOM.

    } else {
      if (typeof gsap === 'undefined')           console.warn('[Ashford] GSAP not loaded.');
      if (typeof ScrollTrigger === 'undefined')  console.warn('[Ashford] ScrollTrigger not loaded.');
    }


    /* =============================================
       3. AOS — ANIMATE ON SCROLL
       Lightweight fallback for simple reveal animations.
       Add data-aos="fade-up" (etc.) to any element.
    ============================================= */
    if (typeof AOS !== 'undefined') {
      AOS.init({
        duration:   800,    // Animation duration in ms
        once:       true,   // Animate only once (not on scroll back)
        offset:     80,     // Trigger distance from viewport bottom (px)
        easing:     'ease-out-cubic',
        anchorPlacement: 'top-bottom', // Trigger when top of element hits bottom of viewport
      });

      // If Locomotive is active, AOS needs manual refresh on Locomotive's scroll event
      if (locoScroll) {
        locoScroll.on('scroll', function () {
          AOS.refresh();
        });
      }

      console.log('[Ashford] AOS initialized.');
    } else {
      console.warn('[Ashford] AOS not loaded.');
    }


    /* =============================================
       4. SPLITTING.JS
       Text character/word splitting for animations.
       Automatically targets elements with data-splitting.
       Works great combined with GSAP stagger animations.

       Usage in HTML:
         <h1 data-splitting>Your headline here</h1>

       Then animate in GSAP:
         gsap.from('.word', { y: 60, opacity: 0, stagger: 0.04 });
    ============================================= */
    if (typeof Splitting !== 'undefined') {
      // Run on all elements that declare data-splitting
      const splitTargets = document.querySelectorAll('[data-splitting]');

      if (splitTargets.length) {
        Splitting({ target: splitTargets });
        console.log(`[Ashford] Splitting.js applied to ${splitTargets.length} element(s).`);
      } else {
        // Still call once so it's ready when content is added later
        Splitting();
        console.log('[Ashford] Splitting.js initialized (no data-splitting targets yet).');
      }
    } else {
      console.warn('[Ashford] Splitting.js not loaded.');
    }


    /* =============================================
       HERO ENTRANCE TIMELINE
       Runs after Splitting so .char elements exist.
       All elements start invisible (set via gsap.set),
       then a master timeline chains them in sequence.
    ============================================= */
    if (typeof gsap !== 'undefined') {

      // ── Set initial (hidden) states — index.html hero only ──
      const isIndexPage = !!document.querySelector('#hero');

      if (isIndexPage) {
        gsap.set('.hero__badge',         { opacity: 0, y: 16 });
        gsap.set('.hero__heading .char', { opacity: 0, y: 30 });
        gsap.set('.hero__sub',           { opacity: 0, y: 20 });
        gsap.set('.hero__ctas',          { opacity: 0, y: 20 });
        gsap.set('.hero__trust',         { opacity: 0 });
        gsap.set('#hero-canvas',         { opacity: 0 });
      }

      // ── Master entrance timeline — index.html only ──
      if (isIndexPage) {
        const heroTl = gsap.timeline({
          delay: 0.2,
          defaults: { ease: 'power3.out' },
        });

        heroTl
          .to('.hero__badge', { opacity: 1, y: 0, duration: 0.5 })
          .to('.hero__heading .char', { opacity: 1, y: 0, duration: 0.6, stagger: 0.02 }, '-=0.1')
          .to('#hero-canvas', { opacity: 1, duration: 1.6, ease: 'power2.inOut' }, '<')
          .to('.hero__sub',   { opacity: 1, y: 0, duration: 0.6 }, '-=0.8')
          .to('.hero__ctas',  { opacity: 1, y: 0, duration: 0.5 }, '-=0.4')
          .to('.hero__trust', { opacity: 1, duration: 0.4 },       '-=0.2');

        console.log('[Ashford] Hero entrance timeline armed.');
      }

      // ── GSAP button hover — scale + salmon glow ────
      // Primary buttons
      document.querySelectorAll('.btn--primary').forEach(function (btn) {
        btn.addEventListener('mouseenter', function () {
          gsap.to(btn, {
            scale: 1.03,
            boxShadow: '0 0 30px ' + THEME().glowStrong,
            duration: 0.28,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        });
        btn.addEventListener('mouseleave', function () {
          gsap.to(btn, {
            scale: 1,
            boxShadow: '0 0 0px rgba(91,192,190,0)',
            duration: 0.28,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        });
      });

      // ── Social proof bar entrance + counter ──────
      const proofBar     = document.querySelector('.proof-bar');
      const proofCounter = document.getElementById('proof-counter');

      if (proofBar && typeof ScrollTrigger !== 'undefined') {
        // Start hidden
        gsap.set(proofBar, { opacity: 0, y: 20 });

        // Slide up when strip enters viewport
        ScrollTrigger.create({
          trigger: '#social-proof',
          scroller: scrollContainer || window,
          start: 'top 95%',
          once: true,
          onEnter: function () {
            gsap.to(proofBar, {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: 'power3.out',
            });

            // Counter — count up from 0 → 3
            if (proofCounter) {
              const obj = { val: 0 };
              gsap.to(obj, {
                val: 3,
                duration: 1.1,
                delay: 0.3,
                ease: 'power2.out',
                onUpdate: function () {
                  proofCounter.textContent = Math.round(obj.val);
                },
              });
            }
          },
        });
      }

      // Outline buttons
      document.querySelectorAll('.btn--outline').forEach(function (btn) {
        btn.addEventListener('mouseenter', function () {
          gsap.to(btn, {
            scale: 1.03,
            borderColor: THEME().teal,
            boxShadow: '0 0 20px ' + THEME().glow,
            duration: 0.28,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        });
        btn.addEventListener('mouseleave', function () {
          gsap.to(btn, {
            scale: 1,
            borderColor: THEME().slate,
            boxShadow: '0 0 0px rgba(91,192,190,0)',
            duration: 0.28,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        });
      });

      // ── PAIN SECTION — scroll-triggered animations ──
      if (typeof ScrollTrigger !== 'undefined' && document.querySelector('#pain')) {

        // Left block: label → heading → body → rule, staggered fade-up
        gsap.set(['.pain__label', '.pain__heading', '.pain__body', '.pain__rule'], {
          opacity: 0, y: 30,
        });

        gsap.to(['.pain__label', '.pain__heading', '.pain__body', '.pain__rule'], {
          opacity: 1,
          y: 0,
          duration: 0.7,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.pain__left',
            scroller: scrollContainer || window,
            start: 'top 78%',
            once: true,
          },
        });

        // Right: each pain item staggered fade-up
        gsap.set('.pain__item', { opacity: 0, y: 20 });

        gsap.to('.pain__item', {
          opacity: 1,
          y: 0,
          duration: 0.55,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.pain__list',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Numbers: animate color to teal on scroll
        gsap.to('.pain__num', {
          color: THEME().teal,
          duration: 0.55,
          stagger: 0.1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.pain__list',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Transition CTA — fades in last
        gsap.set('.pain__transition', { opacity: 0 });

        gsap.to('.pain__transition', {
          opacity: 1,
          duration: 0.5,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.pain__transition',
            scroller: scrollContainer || window,
            start: 'top 92%',
            once: true,
          },
        });

        // ── Vertical line draw (strokeDashoffset scrub) ──
        const painVlinePath = document.querySelector('.pain__vline-path');
        if (painVlinePath) {
          gsap.to(painVlinePath, {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: '#pain',
              scroller: scrollContainer || window,
              start: 'top 75%',
              end: 'bottom 25%',
              scrub: 1.2,
            },
          });
        }
      }

      // ── VALUE PROPS — scroll-triggered animations ──
      if (typeof ScrollTrigger !== 'undefined' && document.querySelector('#value-props')) {

        // Left block: label → heading → body → cta, staggered fade-up
        gsap.set(['.vp__label', '.vp__heading', '.vp__body', '.vp__left .btn'], {
          opacity: 0, y: 30,
        });

        gsap.to(['.vp__label', '.vp__heading', '.vp__body', '.vp__left .btn'], {
          opacity: 1,
          y: 0,
          duration: 0.7,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.vp__left',
            scroller: scrollContainer || window,
            start: 'top 78%',
            once: true,
          },
        });

        // Cards: stagger fade-up from y:40
        gsap.set('.vp__card', { opacity: 0, y: 40 });

        gsap.to('.vp__card', {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.vp__cards',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Card icons: scale 0.8 → 1, synced with card stagger
        gsap.set('.vp__card-icon', { scale: 0.8, opacity: 0 });

        gsap.to('.vp__card-icon', {
          scale: 1,
          opacity: 1,
          duration: 0.55,
          stagger: 0.12,
          ease: 'back.out(1.8)',
          scrollTrigger: {
            trigger: '.vp__cards',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Card hover — subtle border glow, no lift
        document.querySelectorAll('.vp__card').forEach(function (card) {
          card.addEventListener('mouseenter', function () {
            gsap.to(card, {
              borderColor: THEME().teal,
              boxShadow: '0 0 24px ' + THEME().glow,
              duration: 0.25,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          });
          card.addEventListener('mouseleave', function () {
            gsap.to(card, {
              borderColor: THEME().slate,
              boxShadow: '0 0 0px rgba(91,192,190,0)',
              duration: 0.25,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          });
        });
      }

      // ── HOW IT WORKS — scroll-triggered animations ──
      if (typeof ScrollTrigger !== 'undefined' && document.querySelector('#how-it-works')) {

        // Live stat counter 0 → 47
        const hiwCounter = document.getElementById('hiw-counter');
        if (hiwCounter) {
          gsap.set('.hiw__live-stat', { opacity: 0, y: -10 });
          ScrollTrigger.create({
            trigger: '#how-it-works',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
            onEnter: function () {
              gsap.to('.hiw__live-stat', { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' });
              const obj = { val: 0 };
              gsap.to(obj, {
                val: 47,
                duration: 2.2,
                delay: 0.3,
                ease: 'power2.out',
                onUpdate: function () {
                  hiwCounter.textContent = Math.round(obj.val);
                },
              });
            },
          });
        }

        // Header: label → heading → subline fade up
        gsap.set(['.hiw__label', '.hiw__heading', '.hiw__subline'], { opacity: 0, y: 25 });

        gsap.to(['.hiw__label', '.hiw__heading', '.hiw__subline'], {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.hiw__header',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Cards stagger in left to right, y:40 → 0
        gsap.set('.hiw__card', { opacity: 0, y: 40 });

        gsap.to('.hiw__card', {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.15,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.hiw__cards',
            scroller: scrollContainer || window,
            start: 'top 82%',
            once: true,
          },
        });

        // Connector line draws left to right via scaleX 0 → 1
        const connectorInner = document.querySelector('.hiw__connector-inner');
        if (connectorInner) {
          gsap.to(connectorInner, {
            scaleX: 1,
            duration: 1.4,
            ease: 'power2.inOut',
            scrollTrigger: {
              trigger: '.hiw__connector',
              scroller: scrollContainer || window,
              start: 'top 88%',
              once: true,
            },
          });
        }

        // Card hover — GSAP border lift with teal color
        document.querySelectorAll('.hiw__card').forEach(function (card) {
          card.addEventListener('mouseenter', function () {
            gsap.to(card, {
              y: -4,
              borderColor: THEME().teal,
              boxShadow: '0 8px 32px ' + THEME().glow,
              duration: 0.28,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          });
          card.addEventListener('mouseleave', function () {
            gsap.to(card, {
              y: 0,
              borderColor: THEME().slate,
              boxShadow: '0 0 0px rgba(91,192,190,0)',
              duration: 0.28,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          });
        });
      }

      // ── NICHES — scroll-triggered animations ──
      if (typeof ScrollTrigger !== 'undefined' && document.querySelector('#niches')) {

        // Header: label → heading → subline fade up
        gsap.set(['.niches__label', '.niches__heading', '.niches__subline'], {
          opacity: 0, y: 25,
        });

        gsap.to(['.niches__label', '.niches__heading', '.niches__subline'], {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.niches__header',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Cards: stagger from y:50 opacity:0
        gsap.set('.niches__card', { opacity: 0, y: 50 });

        gsap.to('.niches__card', {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.15,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.niches__cards',
            scroller: scrollContainer || window,
            start: 'top 82%',
            once: true,
            onEnter: function () {
              // Start infinite float on each icon, offset by index so they drift independently
              document.querySelectorAll('.niches__card-icon').forEach(function (icon, i) {
                gsap.to(icon, {
                  y: -6,
                  duration: 2.4,
                  repeat: -1,
                  yoyo: true,
                  ease: 'sine.inOut',
                  delay: 0.7 + i * 0.22, // offset: first icon starts first, each 0.22s later
                });
              });
            },
          },
        });

        // Bottom "not listed" link fades in
        gsap.set('.niches__more', { opacity: 0 });

        gsap.to('.niches__more', {
          opacity: 1,
          duration: 0.5,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.niches__more',
            scroller: scrollContainer || window,
            start: 'top 92%',
            once: true,
          },
        });

        // Card hover — teal border, bg stays dark
        document.querySelectorAll('.niches__card').forEach(function (card) {
          card.addEventListener('mouseenter', function () {
            gsap.to(card, {
              borderColor: THEME().teal,
              backgroundColor: THEME().bg,
              duration: 0.25,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          });
          card.addEventListener('mouseleave', function () {
            gsap.to(card, {
              borderColor: THEME().slate,
              backgroundColor: THEME().bg,
              duration: 0.25,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          });
        });
      }

      // ── OBJECTIONS / FAQ ACCORDION ────────────────
      if (typeof ScrollTrigger !== 'undefined' && document.querySelector('#objections')) {

        // Header fade-up
        gsap.set(['.faq__label', '.faq__heading', '.faq__subline'], { opacity: 0, y: 25 });

        gsap.to(['.faq__label', '.faq__heading', '.faq__subline'], {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.faq__header',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // FAQ items stagger in
        gsap.set('.faq__item', { opacity: 0, y: 20 });

        gsap.to('.faq__item', {
          opacity: 1,
          y: 0,
          duration: 0.5,
          stagger: 0.08,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.faq__list',
            scroller: scrollContainer || window,
            start: 'top 82%',
            once: true,
          },
        });

        // ── Accordion interaction ──────────────────
        const faqItems = document.querySelectorAll('[data-faq]');
        let activeItem = faqItems.length ? faqItems[0] : null;

        // Open an item with GSAP height animation
        function openFaq(item) {
          const answer = item.querySelector('.faq__answer');
          const icon   = item.querySelector('.faq__icon');
          const btn    = item.querySelector('.faq__question');

          // Animate height from 0 to content height
          gsap.to(answer, {
            height: answer.scrollHeight,
            duration: 0.42,
            ease: 'power3.out',
            overwrite: true,
          });
          // Rotate + icon 45deg → becomes ×
          gsap.to(icon, {
            rotate: 45,
            duration: 0.28,
            ease: 'power2.out',
            overwrite: true,
          });
          btn.setAttribute('aria-expanded', 'true');
        }

        // Close an item
        function closeFaq(item) {
          const answer = item.querySelector('.faq__answer');
          const icon   = item.querySelector('.faq__icon');
          const btn    = item.querySelector('.faq__question');

          gsap.to(answer, {
            height: 0,
            duration: 0.35,
            ease: 'power3.inOut',
            overwrite: true,
          });
          gsap.to(icon, {
            rotate: 0,
            duration: 0.25,
            ease: 'power2.out',
            overwrite: true,
          });
          btn.setAttribute('aria-expanded', 'false');
        }

        // Initialise first item open
        if (activeItem) {
          const firstAnswer = activeItem.querySelector('.faq__answer');
          const firstIcon   = activeItem.querySelector('.faq__icon');
          gsap.set(firstAnswer, { height: 'auto' });
          gsap.set(firstIcon,   { rotate: 45 });
        }

        // Wire click handlers
        faqItems.forEach(function (item) {
          item.querySelector('.faq__question').addEventListener('click', function () {
            if (item === activeItem) {
              // Toggle closed
              closeFaq(item);
              activeItem = null;
            } else {
              // Close current, open new
              if (activeItem) closeFaq(activeItem);
              openFaq(item);
              activeItem = item;
            }
          });
        });
      }

    }

    /* =============================================
       4e. TESTIMONIAL
    ============================================= */
    {
      const testimonialSection = document.querySelector('#testimonial');

      if (testimonialSection) {

        // Section label
        gsap.from('#testimonial .section-label', {
          opacity: 0, y: 16, duration: 0.6, ease: 'power2.out',
          scrollTrigger: {
            trigger: '#testimonial .section-label',
            scroller: scrollContainer || window,
            start: 'top 85%',
            once: true,
          },
        });

        // Quote block — fade + slight scale in
        gsap.from('.testimonial__quote-wrap', {
          opacity: 0, scale: 0.97, y: 32,
          duration: 0.9, ease: 'power3.out',
          scrollTrigger: {
            trigger: '.testimonial__quote-wrap',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Attribution — slightly delayed
        gsap.from('.testimonial__attribution', {
          opacity: 0, y: 14, duration: 0.7, ease: 'power2.out', delay: 0.18,
          scrollTrigger: {
            trigger: '.testimonial__attribution',
            scroller: scrollContainer || window,
            start: 'top 88%',
            once: true,
          },
        });

        // Rule — draw from center
        gsap.from('.testimonial__rule', {
          scaleX: 0, duration: 0.55, ease: 'power2.out',
          transformOrigin: 'center center',
          scrollTrigger: {
            trigger: '.testimonial__rule',
            scroller: scrollContainer || window,
            start: 'top 88%',
            once: true,
          },
        });

        // Stats — stagger in
        gsap.from('.testimonial__stat', {
          opacity: 0, y: 24, stagger: 0.15, duration: 0.7, ease: 'power2.out',
          scrollTrigger: {
            trigger: '.testimonial__stats',
            scroller: scrollContainer || window,
            start: 'top 85%',
            once: true,
          },
        });

        // Counters — animate number values
        document.querySelectorAll('.testimonial__stat-number[data-count]').forEach(function (el) {
          const target = parseInt(el.getAttribute('data-count'), 10);
          if (isNaN(target) || target === 0) return;

          gsap.fromTo(el,
            { innerText: 0 },
            {
              innerText: target,
              duration: 1.6,
              ease: 'power2.out',
              snap: { innerText: 1 },
              scrollTrigger: {
                trigger: el,
                scroller: scrollContainer || window,
                start: 'top 88%',
                once: true,
              },
            }
          );
        });

      }
    }

    /* =============================================
       4f. CTA FINAL
    ============================================= */
    {
      const ctaSection = document.querySelector('#cta-final');

      if (ctaSection) {

        // Heading chars — slide up from clipped lines
        gsap.from('#cta-final .char', {
          opacity: 0, y: '110%',
          duration: 0.65, ease: 'power3.out',
          stagger: { amount: 0.45 },
          scrollTrigger: {
            trigger: '.cta-final__heading',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Sub + urgency lines
        gsap.from(['.cta-final__sub', '.cta-final__urgency'], {
          opacity: 0, y: 20, stagger: 0.12, duration: 0.7, ease: 'power2.out',
          scrollTrigger: {
            trigger: '.cta-final__sub',
            scroller: scrollContainer || window,
            start: 'top 85%',
            once: true,
          },
        });

        // Form fields + submit button — stagger in
        gsap.from('.cta-final__field, .cta-final__submit', {
          opacity: 0, y: 22, stagger: 0.09, duration: 0.6, ease: 'power2.out',
          scrollTrigger: {
            trigger: '.cta-final__form',
            scroller: scrollContainer || window,
            start: 'top 85%',
            once: true,
          },
        });

        // Focus glow on inputs — GSAP owns it (no CSS transition)
        document.querySelectorAll('.cta-final__input').forEach(function (input) {
          input.addEventListener('focus', function () {
            gsap.to(input, {
              boxShadow: '0 0 0 3px ' + THEME().glowStrong,
              duration: 0.2, ease: 'power1.out', overwrite: 'auto',
            });
          });
          input.addEventListener('blur', function () {
            gsap.to(input, {
              boxShadow: '0 0 0 0px rgba(91,192,190,0)',
              duration: 0.22, ease: 'power1.in', overwrite: 'auto',
            });
          });
        });

        // ── Floating micro particles ──
        const particlesWrap = document.getElementById('cta-particles');
        if (particlesWrap) {
          const particleCount = 9;
          const particles = [];

          for (let i = 0; i < particleCount; i++) {
            const dot = document.createElement('div');
            dot.className = 'cta-particle';
            // Random start position within the section
            gsap.set(dot, {
              left:    Math.random() * 100 + '%',
              top:     Math.random() * 100 + '%',
              opacity: Math.random() * 0.12 + 0.03,
            });
            particlesWrap.appendChild(dot);
            particles.push(dot);
          }

          // Each particle floats on its own independent loop
          particles.forEach(function (dot, i) {
            (function animateDot() {
              gsap.to(dot, {
                x: (Math.random() - 0.5) * 80,
                y: (Math.random() - 0.5) * 80,
                opacity: Math.random() * 0.12 + 0.03,
                duration: 6 + Math.random() * 6,
                ease: 'sine.inOut',
                onComplete: animateDot,
              });
            })();
          });
        }

      }
    }

    /* =============================================
       4g. REP BRIDGE (index.html join-team section)
    ============================================= */
    {
      const repBridge = document.querySelector('#join-team');

      if (repBridge) {

        // All children fade + slide up with stagger
        gsap.from('#join-team .rep-bridge__label, #join-team .rep-bridge__heading, #join-team .rep-bridge__sub, #join-team .rep-bridge__stats, #join-team .rep-bridge__cta', {
          opacity: 0, y: 30, stagger: 0.1, duration: 0.7, ease: 'power3.out',
          scrollTrigger: {
            trigger: repBridge,
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Stat number counters
        document.querySelectorAll('.rep-bridge__stat-num[data-rep-count]').forEach(function (el) {
          const target = parseInt(el.getAttribute('data-rep-count'), 10);
          const obj = { val: 0 };
          gsap.to(obj, {
            val: target,
            duration: 1.4,
            ease: 'power2.out',
            onUpdate: function () { el.textContent = Math.round(obj.val); },
            scrollTrigger: {
              trigger: '.rep-bridge__stats',
              scroller: scrollContainer || window,
              start: 'top 85%',
              once: true,
            },
          });
        });

      }
    }

    /* =============================================
       4h. REPS PAGE ANIMATIONS (reps.html only)
       Gated so these only run when reps.html elements exist.
    ============================================= */
    {
      const isRepsPage = !!document.querySelector('#reps-hero');

      if (isRepsPage) {

        // ── Hero entrance ──
        gsap.set('#hero-canvas', { opacity: 0 });
        const heroTl = gsap.timeline({ delay: 0.15 });
        heroTl
          .from('.reps-hero__badge', { opacity: 0, y: 16, duration: 0.5, ease: 'power2.out' })
          .from('#reps-hero .char', {
            opacity: 0, y: '110%', duration: 0.65, ease: 'power3.out',
            stagger: { amount: 0.5 },
          }, '-=0.1')
          .to('#hero-canvas', { opacity: 1, duration: 1.4, ease: 'power2.inOut' }, '<')
          .from('.reps-hero__sub', { opacity: 0, y: 20, duration: 0.6, ease: 'power2.out' }, '-=0.6')
          .from('.reps-hero__trust-items .reps-hero__trust-item', {
            opacity: 0, y: 16, stagger: 0.1, duration: 0.5, ease: 'power2.out',
          }, '-=0.3')
          .from('.reps-hero__cta', { opacity: 0, y: 16, duration: 0.5, ease: 'power2.out' }, '-=0.2');

        // ── Two Ways to Earn — cards slide in from opposite sides ──
        gsap.from('#two-ways .section-label, #two-ways .two-ways__heading', {
          opacity: 0, y: 24, stagger: 0.1, duration: 0.65, ease: 'power3.out',
          scrollTrigger: {
            trigger: '#two-ways',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('.two-ways__card--active', {
          opacity: 0, x: -50, duration: 0.8, ease: 'power3.out',
          scrollTrigger: {
            trigger: '.two-ways__cards',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('.two-ways__card--passive', {
          opacity: 0, x: 50, duration: 0.8, ease: 'power3.out',
          scrollTrigger: {
            trigger: '.two-ways__cards',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // ── What We Provide ──
        gsap.from('#what-we-provide .section-label, #what-we-provide .wep__heading, #what-we-provide .wep__subline', {
          opacity: 0, y: 24, stagger: 0.1, duration: 0.65, ease: 'power3.out',
          scrollTrigger: {
            trigger: '#what-we-provide',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('.wep__card', {
          opacity: 0, y: 36, stagger: 0.1, duration: 0.65, ease: 'power3.out',
          scrollTrigger: {
            trigger: '.wep__grid',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // ── The Numbers ──
        gsap.from('#the-numbers .section-label, .numbers__heading', {
          opacity: 0, y: 24, stagger: 0.1, duration: 0.65, ease: 'power3.out',
          scrollTrigger: {
            trigger: '#the-numbers',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // Commission bar — fill segments left to right
        ScrollTrigger.create({
          trigger: '.numbers__bar',
          scroller: scrollContainer || window,
          start: 'top 80%',
          once: true,
          onEnter: function () {
            gsap.from('.numbers__bar-seg', {
              scaleX: 0,
              transformOrigin: 'left center',
              duration: 1.1,
              ease: 'power3.out',
              stagger: 0.15,
            });
          },
        });

        // Scenario rows stagger in
        gsap.from('.numbers__scenario', {
          opacity: 0, x: -20, stagger: 0.12, duration: 0.6, ease: 'power2.out',
          scrollTrigger: {
            trigger: '.numbers__scenarios',
            scroller: scrollContainer || window,
            start: 'top 82%',
            once: true,
          },
        });

        // ── Who We're Looking For ──
        gsap.from('#who-we-want .section-label, .wwl__heading', {
          opacity: 0, y: 24, stagger: 0.1, duration: 0.65, ease: 'power3.out',
          scrollTrigger: {
            trigger: '#who-we-want',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('.wwl__col', {
          opacity: 0, y: 30, stagger: 0.15, duration: 0.7, ease: 'power3.out',
          scrollTrigger: {
            trigger: '.wwl__cols',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('.wwl__item', {
          opacity: 0, x: -12, stagger: 0.07, duration: 0.5, ease: 'power2.out',
          scrollTrigger: {
            trigger: '.wwl__cols',
            scroller: scrollContainer || window,
            start: 'top 78%',
            once: true,
          },
        });

        // ── How It Works (reps) ──
        gsap.from('#rep-process .section-label, .rep-process__heading, .rep-process__subline', {
          opacity: 0, y: 24, stagger: 0.1, duration: 0.65, ease: 'power3.out',
          scrollTrigger: {
            trigger: '#rep-process',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('.rep-process__card', {
          opacity: 0, y: 36, stagger: 0.12, duration: 0.65, ease: 'power3.out',
          scrollTrigger: {
            trigger: '.rep-process__cards',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        // ── Apply Form ──
        gsap.from('#apply .section-label, .apply__heading, .apply__sub', {
          opacity: 0, y: 24, stagger: 0.1, duration: 0.65, ease: 'power3.out',
          scrollTrigger: {
            trigger: '#apply',
            scroller: scrollContainer || window,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('.apply__field, .apply__submit', {
          opacity: 0, y: 20, stagger: 0.08, duration: 0.55, ease: 'power2.out',
          scrollTrigger: {
            trigger: '.apply__form',
            scroller: scrollContainer || window,
            start: 'top 82%',
            once: true,
          },
        });

        // Focus glow on apply form inputs
        document.querySelectorAll('.apply__input').forEach(function (input) {
          input.addEventListener('focus', function () {
            gsap.to(input, { boxShadow: '0 0 0 3px ' + THEME().glowStrong, duration: 0.2, ease: 'power1.out', overwrite: 'auto' });
          });
          input.addEventListener('blur', function () {
            gsap.to(input, { boxShadow: '0 0 0 0px rgba(91,192,190,0)', duration: 0.22, ease: 'power1.in', overwrite: 'auto' });
          });
        });

        // ── Two Ways — Learn More toggle ──
        document.querySelectorAll('.two-ways__learn-more').forEach(function (btn) {
          var targetId = btn.getAttribute('data-target');
          var panel = document.getElementById(targetId);
          if (!panel) return;

          // Set initial collapsed state
          gsap.set(panel, { height: 0, marginTop: 0 });

          btn.addEventListener('click', function () {
            var isExpanded = btn.getAttribute('aria-expanded') === 'true';

            if (isExpanded) {
              // Collapse
              gsap.to(panel, { height: 0, marginTop: 0, duration: 0.4, ease: 'power2.inOut',
                onComplete: function () { panel.setAttribute('aria-hidden', 'true'); }
              });
              btn.setAttribute('aria-expanded', 'false');
              btn.textContent = 'Learn More →';
            } else {
              // Expand — measure natural height first
              panel.setAttribute('aria-hidden', 'false');
              gsap.set(panel, { height: 'auto', marginTop: 20 });
              var fullH = panel.offsetHeight;
              gsap.fromTo(panel,
                { height: 0, marginTop: 0 },
                { height: fullH, marginTop: 20, duration: 0.45, ease: 'power2.out' }
              );
              btn.setAttribute('aria-expanded', 'true');
              btn.textContent = 'Show Less ↑';
            }

            // Keep Locomotive Scroll in sync after layout change
            if (window.locomotiveScroll) {
              setTimeout(function () { window.locomotiveScroll.update(); }, 500);
            }
          });
        });

      }
    }


    /* =============================================
       5. LOTTIE — VECTOR ANIMATIONS
       Utility function to mount a Lottie animation
       from a JSON file into a container element.

       Usage:
         window.ashfordLottie.load({
           container: document.getElementById('lottie-container'),
           path: './assets/animation.json',
           loop: true,
           autoplay: true,
         });
    ============================================= */
    if (typeof lottie !== 'undefined') {

      /**
       * Load a Lottie animation into a container.
       * @param {Object} opts
       * @param {HTMLElement} opts.container - Mount target element
       * @param {string}      opts.path      - Path to animation JSON
       * @param {boolean}     [opts.loop]    - Loop animation (default true)
       * @param {boolean}     [opts.autoplay]- Autoplay (default true)
       * @param {string}      [opts.renderer]- 'svg' | 'canvas' | 'html' (default 'svg')
       * @returns {AnimationItem}
       */
      function loadLottie(opts) {
        return lottie.loadAnimation({
          container:  opts.container,
          path:       opts.path,
          renderer:   opts.renderer || 'svg',
          loop:       opts.loop !== undefined ? opts.loop : true,
          autoplay:   opts.autoplay !== undefined ? opts.autoplay : true,
        });
      }

      // Expose globally
      window.ashfordLottie = { load: loadLottie };

      console.log('[Ashford] Lottie initialized.');

      // TODO: Load specific Lottie animations here as assets are added
      // Example:
      // const heroAnim = window.ashfordLottie.load({
      //   container: document.getElementById('hero-lottie'),
      //   path: './assets/hero-animation.json',
      // });

    } else {
      console.warn('[Ashford] Lottie not loaded.');
    }


    /* =============================================
       6. THREE.JS — 3D / PARTICLE EFFECTS
       Utility scaffold for Three.js scenes.
       Intended primarily for the hero section background.

       To activate: create a <canvas id="hero-canvas">
       inside the #hero section and uncomment the
       init block below.
    ============================================= */
    if (typeof THREE !== 'undefined') {

      /**
       * Initialize a Three.js particle field on a canvas.
       * @param {string} canvasId - ID of the target <canvas> element
       * @returns {{ scene, camera, renderer, particles }|null}
       */
      function initParticleScene(canvasId) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) {
          console.warn('[Ashford] Three.js canvas #' + canvasId + ' not found.');
          return null;
        }

        // Scene
        const scene = new THREE.Scene();

        // Camera — use window dimensions for full-bleed canvas
        const camera = new THREE.PerspectiveCamera(
          65,
          window.innerWidth / window.innerHeight,
          0.1,
          1000
        );
        camera.position.z = 6;

        // Renderer
        const renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,      // transparent bg — page background shows through
          antialias: false, // off for performance on a background effect
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        renderer.setClearColor(THEME().bgHex, 1); // matches current hero bg

        // Particles — sparse, distant stars
        const particleCount = 480;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount * 3; i++) {
          positions[i] = (Math.random() - 0.5) * 28;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
          color: THEME().particleHex, // accent color for current theme
          size: 0.014,                // very fine — distant stars
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.2,               // barely there, not a particle explosion
        });

        const particles = new THREE.Points(geometry, material);
        scene.add(particles);

        // Expose particles globally for scroll parallax (set in Locomotive listener above)
        window._heroParticles = particles;

        // Animation loop — very slow drift
        let frameId;
        function animate() {
          frameId = requestAnimationFrame(animate);
          particles.rotation.y += 0.00045;
          particles.rotation.x += 0.00015;
          renderer.render(scene, camera);
        }
        animate();

        // Watch for theme changes — update clear color + particle color live
        const themeObserver = new MutationObserver(function() {
          renderer.setClearColor(THEME().bgHex, 1);
          material.color.setHex(THEME().particleHex);
        });
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

        // Handle resize — use window dimensions for full-bleed canvas
        function onResize() {
          const w = window.innerWidth;
          const h = window.innerHeight;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        }
        window.addEventListener('resize', onResize, { passive: true });

        console.log('[Ashford] Three.js particle scene initialized on #' + canvasId);

        return { scene, camera, renderer, particles, destroy() {
          cancelAnimationFrame(frameId);
          window.removeEventListener('resize', onResize);
          themeObserver.disconnect();
          renderer.dispose();
        }};
      }

      // Expose globally
      window.ashfordThree = { initParticleScene };

      console.log('[Ashford] Three.js ready.');

      // Activate the hero particle field — canvas is in the DOM at this point
      window.ashfordThree.initParticleScene('hero-canvas');

    } else {
      console.warn('[Ashford] Three.js not loaded.');
    }


    /* =============================================
       PAGE TRANSITION
       Intercepts clicks on cross-page links
       (index.html ↔ reps.html) and plays a teal
       wipe before navigating.
    ============================================= */
    (function initPageTransition() {
      const overlay = document.getElementById('page-transition');
      if (!overlay || typeof gsap === 'undefined') return;

      // Match links that point to either HTML file (relative or same-origin)
      const NAV_PATTERN = /\b(index\.html|reps\.html)\b/;

      function isTransitionLink(href) {
        if (!href) return false;
        // Ignore anchors-only (#section)
        if (href.startsWith('#')) return false;
        // Internal link matching our two pages
        if (NAV_PATTERN.test(href)) return true;
        return false;
      }

      document.addEventListener('click', function (e) {
        const link = e.target.closest('a[href]');
        if (!link) return;

        const href = link.getAttribute('href');
        if (!isTransitionLink(href)) return;

        e.preventDefault();

        // Enable pointer-events during animation so it blocks clicks
        overlay.style.pointerEvents = 'auto';

        gsap.fromTo(overlay,
          { clipPath: 'inset(100% 0 0 0)' },
          {
            clipPath: 'inset(0% 0 0 0)',
            duration: 0.5,
            ease: 'power3.inOut',
            onComplete: function () {
              // Flag tells the new page to skip the loader and exit the overlay instead
              sessionStorage.setItem('transitioning', 'true');
              window.location.href = href;
            }
          }
        );
      });
    })();

    /* =============================================
       THEME RIPPLE ANIMATION
       Triggered by the pill toggle in the nav.
       Expands a coloured circle from the button,
       switches data-theme at midpoint, then fades.
       Exposed as window.ashfordTheme.toggle(isDark)
       so script.js can call it on click.
    ============================================= */
    (function initThemeRipple() {
      const ripple = document.getElementById('theme-ripple');
      if (!ripple || typeof gsap === 'undefined') return;

      function triggerRipple(currentlyDark) {
        const toggle = document.getElementById('themeToggle');
        const rect   = toggle ? toggle.getBoundingClientRect()
                               : { left: window.innerWidth - 60, top: 20, width: 44, height: 24 };
        const cx = rect.left + rect.width  / 2;
        const cy = rect.top  + rect.height / 2;

        // Diameter must cover the furthest screen corner from the toggle position
        const diameter = Math.sqrt(
          Math.pow(window.innerWidth,  2) +
          Math.pow(window.innerHeight, 2)
        ) * 2;

        // Teal for dark→light, deep navy for light→dark
        const colour = currentlyDark ? '#5BC0BE' : '#0B132B';

        gsap.set(ripple, {
          width:      diameter,
          height:     diameter,
          left:       cx - diameter / 2,
          top:        cy - diameter / 2,
          background: colour,
          scale:      0,
          opacity:    1,
        });

        const tl = gsap.timeline();

        tl
          // Expand circle to cover the screen
          .to(ripple, {
            scale:    1,
            duration: 0.6,
            ease:     'power2.inOut',
          })
          // Switch theme at midpoint — user sees the new palette emerge as circle recedes
          .call(function () {
            const html = document.documentElement;
            if (currentlyDark) {
              html.removeAttribute('data-theme');
              localStorage.setItem('ashford-theme', 'light');
            } else {
              html.setAttribute('data-theme', 'dark');
              localStorage.setItem('ashford-theme', 'dark');
            }
            const btn = document.getElementById('themeToggle');
            if (btn) btn.setAttribute('aria-checked', currentlyDark ? 'false' : 'true');
          }, null, 0.3)
          // Fade the circle away, revealing the re-themed page underneath
          .to(ripple, {
            opacity:  0,
            duration: 0.3,
            ease:     'power1.in',
            onComplete: function () {
              // Reset for next toggle
              gsap.set(ripple, { scale: 0, opacity: 1 });
            }
          });
      }

      window.ashfordTheme = { toggle: triggerRipple };
    })();

  }); // end DOMContentLoaded

})();
