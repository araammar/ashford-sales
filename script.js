/* ================================================
   ASHFORD SALES — script.js
   UI interactions: navigation, hamburger menu,
   scroll state, footer year, smooth anchor clicks.
   Keep animation logic in animations.js.
   ================================================ */

(function () {
  'use strict';

  /* -----------------------------------------------
     DOM REFERENCES
  ----------------------------------------------- */
  const navbar     = document.getElementById('navbar');
  const hamburger  = document.getElementById('hamburger');
  const navLinks   = document.getElementById('navLinks');
  const navItems   = navLinks ? navLinks.querySelectorAll('.nav__link') : [];
  const yearEl     = document.getElementById('year');

  /* -----------------------------------------------
     THEME TOGGLE
     Default: light (no data-theme attribute = light).
     Dark mode: data-theme="dark" on <html>.
     Persisted in localStorage.
  ----------------------------------------------- */
  const themeToggle = document.getElementById('themeToggle');
  const html = document.documentElement;

  // Theme is already applied by the inline <head> script (no-FOUC).
  // The toggle fires the ripple animation (animations.js).
  // That animation switches data-theme at its midpoint.
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      const isDark = html.getAttribute('data-theme') === 'dark';
      if (window.ashfordTheme && window.ashfordTheme.toggle) {
        // Premium ripple — animations.js handles the theme switch + localStorage
        window.ashfordTheme.toggle(isDark);
      } else {
        // Fallback: instant switch if GSAP not ready yet
        if (isDark) {
          html.removeAttribute('data-theme');
          localStorage.setItem('ashford-theme', 'light');
        } else {
          html.setAttribute('data-theme', 'dark');
          localStorage.setItem('ashford-theme', 'dark');
        }
      }
    });
  }

  /* -----------------------------------------------
     FOOTER — dynamic year
  ----------------------------------------------- */
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  /* -----------------------------------------------
     NAV — scrolled state
     Adds .scrolled class after user scrolls past
     the hero threshold so the nav gets a bg fill.
     Works with both native scroll and Locomotive.
  ----------------------------------------------- */
  const SCROLL_THRESHOLD = 80; // px

  function onScroll(scrollY) {
    if (!navbar) return;
    if (scrollY > SCROLL_THRESHOLD) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  }

  // Native scroll listener (fallback / also fires during Locomotive)
  window.addEventListener('scroll', function () {
    onScroll(window.scrollY);
  }, { passive: true });

  // Expose so animations.js can call it from Locomotive's scroll event
  window.ashfordNav = { onScroll };

  /* -----------------------------------------------
     HAMBURGER MENU — toggle open/close
  ----------------------------------------------- */
  function openMenu() {
    hamburger.classList.add('open');
    navLinks.classList.add('open');
    hamburger.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden'; // prevent page scroll + hide content behind menu
    // Trap focus within menu: first link
    const firstLink = navLinks.querySelector('.nav__link');
    if (firstLink) firstLink.focus();
  }

  function closeMenu() {
    hamburger.classList.remove('open');
    navLinks.classList.remove('open');
    hamburger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = ''; // restore scroll
  }

  function toggleMenu() {
    const isOpen = hamburger.classList.contains('open');
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  }

  if (hamburger) {
    hamburger.addEventListener('click', toggleMenu);
  }

  /* Close menu when a nav link is clicked (mobile) */
  navItems.forEach(function (link) {
    link.addEventListener('click', closeMenu);
  });

  /* Close menu on outside click */
  document.addEventListener('click', function (e) {
    if (!navbar) return;
    if (!navbar.contains(e.target) && navLinks && navLinks.classList.contains('open')) {
      closeMenu();
    }
  });

  /* Close menu on Escape key */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && navLinks && navLinks.classList.contains('open')) {
      closeMenu();
      hamburger.focus();
    }
  });

  /* -----------------------------------------------
     SMOOTH ANCHOR SCROLL
     Overrides default jump for # links so the
     offset accounts for the sticky nav height.
     (Locomotive handles its own smooth scroll;
     this is a native fallback.)
  ----------------------------------------------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href').slice(1);
      if (!targetId) return;

      const target = document.getElementById(targetId);
      if (!target) return;

      // If Locomotive Scroll is initialized, delegate to it
      if (window.locomotiveScroll) {
        e.preventDefault();
        window.locomotiveScroll.scrollTo(target, {
          offset: -72, // nav height
          duration: 1.2,
          easing: [0.25, 0.00, 0.35, 1.00],
        });
        return;
      }

      // Native fallback
      e.preventDefault();
      const navHeight = navbar ? navbar.offsetHeight : 72;
      const targetTop = target.getBoundingClientRect().top + window.scrollY - navHeight;
      window.scrollTo({ top: targetTop, behavior: 'smooth' });
    });
  });

  /* -----------------------------------------------
     ACTIVE NAV LINK HIGHLIGHT
     Highlights the nav link matching the current
     visible section using IntersectionObserver.
  ----------------------------------------------- */
  const sections = document.querySelectorAll('section[id]');

  if ('IntersectionObserver' in window && sections.length) {
    const observerOptions = {
      root: null,
      rootMargin: `-${SCROLL_THRESHOLD + 10}px 0px -50% 0px`,
      threshold: 0,
    };

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;

        const id = entry.target.getAttribute('id');
        navItems.forEach(function (link) {
          const href = link.getAttribute('href');
          link.classList.toggle('active', href === '#' + id);
        });
      });
    }, observerOptions);

    sections.forEach(function (section) {
      observer.observe(section);
    });
  }

})();
