/* ═══════════════════════════════════════════════════════
   Signature Radio UK — main.js
═══════════════════════════════════════════════════════ */



/* ── Ticker ───────────────────────────────────────────
   Measures the first ticker unit and sets the scroll
   distance as a CSS custom property so the loop is
   pixel-perfect at every screen size.
─────────────────────────────────────────────────────── */
(function initTicker() {
  function setup() {
    const track = document.getElementById('tickerTrack');
    if (!track) return;
    const unit = track.querySelector('.ticker-unit');
    if (!unit) return;

    const unitWidth = unit.getBoundingClientRect().width;
    if (!unitWidth) return;

    // Speed: ~80px/s regardless of text length
    const duration = Math.round(unitWidth / 80);
    track.style.setProperty('--ticker-dist', '-' + unitWidth + 'px');
    track.style.setProperty('--ticker-duration', duration + 's');
  }

  // Run after layout; retry once if ticker hasn't injected yet
  if (document.readyState === 'complete') {
    requestAnimationFrame(setup);
  } else {
    window.addEventListener('load', function () { requestAnimationFrame(setup); });
  }
})();

/* ── Video player ─────────────────────────────────────
   Re-initialised when the router restores the homepage.
   Load metadata as the player approaches the viewport.
─────────────────────────────────────────────────────── */
window.SRUK = window.SRUK || {};
window.SRUK_initVideo = function initVideo() {
  if (typeof window.SRUK.cleanupVideo === 'function') window.SRUK.cleanupVideo();

  const container = document.getElementById('videoContainer');
  const video     = document.getElementById('stationVideo');
  const btn       = document.getElementById('videoPlayBtn');

  if (!container || !video) return;

  let videoLoadStarted = false;
  let videoObserver = null;
  function prepareVideo() {
    if (videoLoadStarted) return;
    videoLoadStarted = true;
    video.preload = 'metadata';
    video.load();
  }

  if ('IntersectionObserver' in window) {
    videoObserver = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) {
        prepareVideo();
        videoObserver.disconnect();
      }
    }, { rootMargin: '500px 0px' });
    videoObserver.observe(container);
  } else {
    prepareVideo();
  }

  function play() {
    prepareVideo();
    const playback = video.play();
    if (playback && typeof playback.catch === 'function') playback.catch(resetPlayingState);
  }

  function showPlayingState() {
    container.classList.add('playing');
    if (btn) btn.setAttribute('aria-label', 'Pause video');
  }

  function resetPlayingState() {
    container.classList.remove('playing');
    if (btn) btn.setAttribute('aria-label', 'Play video');
  }

  function pause() {
    video.pause();
    resetPlayingState();
  }

  function togglePlayback() {
    if (video.paused) { play(); } else { pause(); }
  }

  container.addEventListener('click', togglePlayback);
  video.addEventListener('playing', showPlayingState);
  video.addEventListener('pause', resetPlayingState);
  video.addEventListener('ended', resetPlayingState);
  video.addEventListener('error', resetPlayingState);

  window.SRUK.cleanupVideo = function () {
    if (videoObserver) videoObserver.disconnect();
    pause();
    container.removeEventListener('click', togglePlayback);
    video.removeEventListener('playing', showPlayingState);
    video.removeEventListener('pause', resetPlayingState);
    video.removeEventListener('ended', resetPlayingState);
    video.removeEventListener('error', resetPlayingState);
    window.SRUK.cleanupVideo = null;
  };
};
window.SRUK_initVideo();

/* ── Slideshow ────────────────────────────────────────
   Fade transition between slides. Auto-advances every 8s.
   Pauses on hover. Arrow keys, swipe, and dot navigation.
─────────────────────────────────────────────────────── */
window.SRUK = window.SRUK || {};
window.SRUK.cleanupSlideshow = null;

window.SRUK_initSlideshow = function initSlideshow() {
  // Clean up any previous instance before re-initialising
  if (window.SRUK.cleanupSlideshow) {
    window.SRUK.cleanupSlideshow();
    window.SRUK.cleanupSlideshow = null;
  }

  const slideshow = document.getElementById('slideshow');
  if (!slideshow) return;

  const slides   = Array.from(slideshow.querySelectorAll('.slide'));
  const dotsWrap = document.getElementById('slideshowDots');
  const prevBtn  = document.getElementById('slideshowPrev');
  const nextBtn  = document.getElementById('slideshowNext');
  const INTERVAL = 8000;
  const SWIPE_THRESHOLD = 40; // px

  if (!slides.length) return;

  let current = 0;
  let timer;
  let touchStartX = 0;

  function loadSlide(index) {
    const slide = slides[(index + slides.length) % slides.length];
    if (slide && slide.dataset.src && !slide.hasAttribute('src')) {
      slide.src = slide.dataset.src;
      slide.removeAttribute('data-src');
    }
  }

  loadSlide(0);
  loadSlide(1);

  // Build dot indicators
  const dots = slides.map(function (_, i) {
    const dot = document.createElement('button');
    dot.className = 'slideshow-dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('aria-label', 'Go to slide ' + (i + 1));
    dot.addEventListener('click', function () { stopTimer(); goTo(i); startTimer(); });
    dotsWrap.appendChild(dot);
    return dot;
  });

  function goTo(index) {
    slides[current].classList.remove('active');
    dots[current].classList.remove('active');
    current = (index + slides.length) % slides.length;
    slides[current].classList.add('active');
    dots[current].classList.add('active');
    loadSlide(current + 1);
  }

  function next() { goTo(current + 1); }
  function prev() { goTo(current - 1); }

  function startTimer() {
    timer = setInterval(next, INTERVAL);
  }

  function stopTimer() {
    clearInterval(timer);
  }

  if (prevBtn) prevBtn.addEventListener('click', function () { stopTimer(); prev(); startTimer(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { stopTimer(); next(); startTimer(); });

  // Pause auto-advance on hover
  slideshow.addEventListener('mouseenter', stopTimer);
  slideshow.addEventListener('mouseleave', startTimer);

  // Keyboard navigation
  slideshow.setAttribute('tabindex', '0');
  slideshow.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft')  { stopTimer(); prev(); startTimer(); }
    if (e.key === 'ArrowRight') { stopTimer(); next(); startTimer(); }
  });

  // Swipe support
  slideshow.addEventListener('touchstart', function (e) {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });

  slideshow.addEventListener('touchend', function (e) {
    const delta = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(delta) < SWIPE_THRESHOLD) return;
    stopTimer();
    if (delta < 0) next(); else prev();
    startTimer();
  }, { passive: true });

  startTimer();

  // Expose cleanup so the router can stop the timer before swapping pages
  window.SRUK.cleanupSlideshow = stopTimer;
};
window.SRUK_initSlideshow();

/* ── Scroll Reveal ────────────────────────────────────
   Watches all .reveal elements and adds .is-visible
   when they enter the viewport.
─────────────────────────────────────────────────────── */
(function initScrollReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  els.forEach(function (el) { observer.observe(el); });
})();

/* ── Hero About Controls ───────────────────────────── */
(function initHeroAboutControls() {
  document.addEventListener('click', function (event) {
    const toggle = event.target.closest('#heroIntroToggle');
    if (toggle) {
      const panel = document.getElementById('heroIntroPanel');
      const intro = toggle.closest('.hero-intro');
      if (!panel || !intro) return;

      const isOpen = toggle.getAttribute('aria-expanded') !== 'true';
      const hero = intro.closest('.hero');
      const brand = intro.closest('.hero-brand');
      if (hero && isOpen && window.matchMedia('(max-width: 767px) and (orientation: portrait)').matches) {
        hero.style.setProperty('--hero-phone-open-height', `${hero.getBoundingClientRect().height}px`);
        if (brand) brand.style.setProperty('--hero-phone-intro-top', `${intro.offsetTop}px`);
      } else if (hero && !isOpen) {
        hero.style.removeProperty('--hero-phone-open-height');
        brand?.style.removeProperty('--hero-phone-intro-top');
      }
      toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      panel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      panel.inert = !isOpen;
      intro.classList.toggle('is-open', isOpen);
      hero?.classList.toggle('about-open', isOpen);
      return;
    }

    const link = event.target.closest('#heroAboutLink');
    if (!link) return;
    if (link.getAttribute('href') !== '#about') return;

    const aboutSection = document.getElementById('about');
    if (!aboutSection) return;

    event.preventDefault();
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    aboutSection.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  });
})();

/* ── Mobile Nav Toggle ────────────────────────────── */
(function initNav() {
  const toggle = document.getElementById('navToggle');
  const links  = document.getElementById('navLinks');
  const phoneMenuPanel = document.getElementById('pagePhoneMenuPanel');

  if (!toggle || !links) return;

  function setNavOpen(isOpen) {
    links.classList.toggle('open', isOpen);
    toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

    if (phoneMenuPanel && links.parentNode === phoneMenuPanel) {
      phoneMenuPanel.classList.toggle('is-open', isOpen);
      phoneMenuPanel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      phoneMenuPanel.inert = !isOpen;
      document.body.classList.toggle('mobile-nav-open', isOpen);
    }
  }

  toggle.addEventListener('click', function () {
    setNavOpen(!links.classList.contains('open'));
  });

  // Close the overlay after a destination or presenter action is selected.
  links.addEventListener('click', function (event) {
    if (event.target.closest('#phonePresenterLoginAction')) {
      document.getElementById('presenterBubbleBtn')?.click();
      setNavOpen(false);
      return;
    }
    if (event.target.closest('a, #heroPhonePresenterSlot button')) setNavOpen(false);
  });

  if (phoneMenuPanel) {
    phoneMenuPanel.addEventListener('click', function (event) {
      if (event.target === phoneMenuPanel) setNavOpen(false);
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && links.classList.contains('open')) setNavOpen(false);
  });
})();


/* Crossfade the previous photo crop into its new layout after a resize. */
window.SRUK = window.SRUK || {};
window.SRUK_initHeroImageTransition = function initHeroImageTransition() {
  if (typeof window.SRUK.cleanupHeroImageTransition === 'function') window.SRUK.cleanupHeroImageTransition();
  const hero = document.getElementById('siteHero');
  const frame = hero?.querySelector('.hero-image');
  const photo = frame?.querySelector('img');
  if (!photo) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let previousCrop = null;
  let snapshot = null;
  let settleTimer = 0;
  let incoming = null;
  let outgoing = null;
  let captureFrame = 0;
  const coarsePointer = window.matchMedia('(pointer: coarse)');

  function captureCrop() {
    const heroRect = hero.getBoundingClientRect();
    const photoRect = frame.getBoundingClientRect();
    if (!photoRect.width || !photoRect.height) return;
    const style = getComputedStyle(photo);
    previousCrop = {
      left: photoRect.left - heroRect.left,
      top: photoRect.top - heroRect.top,
      width: photoRect.width,
      height: photoRect.height,
      objectPosition: style.objectPosition,
      objectFit: style.objectFit,
      filter: style.filter,
      opacity: getComputedStyle(frame).opacity
    };
  }

  function resetTransition() {
    window.clearTimeout(settleTimer);
    incoming?.cancel();
    outgoing?.cancel();
    incoming = outgoing = null;
    snapshot?.remove();
    snapshot = null;
  }

  function resizePhoto() {
    if (!hero.isConnected) return;
    // On touch devices the image can simply adopt its responsive crop. Building
    // and fading a second full-size image during orientation changes adds a
    // costly compositing layer and can hold the new frame back on iOS Safari.
    if (coarsePointer.matches) {
      resetTransition();
      return;
    }
    if (previousCrop) {
      const nextRect = frame.getBoundingClientRect();
      const widthChange = Math.abs(nextRect.width - previousCrop.width);
      const heightChange = Math.abs(nextRect.height - previousCrop.height);
      // iPad Safari can dispatch viewport resizes as its browser chrome moves
      // during scrolling. Keep the crop current for those small changes, but
      // reserve the crossfade for an actual orientation or layout change.
      if (widthChange < 24 && heightChange < 96) {
        if (snapshot) resetTransition();
        captureCrop();
        return;
      }
    }
    if (reducedMotion.matches || !previousCrop) {
      resetTransition();
      captureCrop();
      return;
    }
    window.clearTimeout(settleTimer);
    incoming?.cancel();
    outgoing?.cancel();
    if (!snapshot) {
      snapshot = document.createElement('div');
      snapshot.className = 'hero-image-resize-snapshot';
      snapshot.setAttribute('aria-hidden', 'true');
      for (const dimension of ['left', 'top', 'width', 'height']) {
        snapshot.style[dimension] = previousCrop[dimension] + 'px';
      }
      const frozenPhoto = photo.cloneNode(false);
      frozenPhoto.removeAttribute('id');
      Object.assign(frozenPhoto.style, {
        animation: 'none', opacity: '1',
        objectFit: previousCrop.objectFit,
        objectPosition: previousCrop.objectPosition,
        filter: previousCrop.filter
      });
      snapshot.appendChild(frozenPhoto);
      hero.appendChild(snapshot);
    }
    snapshot.style.opacity = previousCrop.opacity;
    const targetOpacity = getComputedStyle(frame).opacity;
    // Keep the old crop still while dragging or rotating, then reveal the new one.
    incoming = frame.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' });
    settleTimer = window.setTimeout(function () {
      incoming.cancel();
      const timing = { duration: 500, easing: 'ease-in-out', fill: 'both' };
      incoming = frame.animate([{ opacity: 0 }, { opacity: targetOpacity }], timing);
      outgoing = snapshot.animate([{ opacity: previousCrop.opacity }, { opacity: 0 }], timing);
      incoming.onfinish = function () {
        resetTransition();
        captureCrop();
      };
    }, 120);
  }

  captureFrame = window.requestAnimationFrame(captureCrop);
  const cropObserver = new ResizeObserver(function () {
    if (!snapshot) captureCrop();
  });
  if (!coarsePointer.matches) {
    cropObserver.observe(frame);
    window.addEventListener('resize', resizePhoto);
  }
  reducedMotion.addEventListener('change', resizePhoto);
  window.SRUK.cleanupHeroImageTransition = function () {
    window.cancelAnimationFrame(captureFrame);
    cropObserver.disconnect();
    resetTransition();
    window.removeEventListener('resize', resizePhoto);
    reducedMotion.removeEventListener('change', resizePhoto);
    window.SRUK.cleanupHeroImageTransition = null;
  };
};
window.SRUK_initHeroImageTransition();

/* The same quiet, CSS-animated rain is used on every screen. */
window.SRUK_initHeroRain = function initHeroRain() {
  if (typeof window.SRUK.cleanupHeroRain === 'function') window.SRUK.cleanupHeroRain();
  const heroAmbient = document.getElementById('heroAmbientVisualizer');
  if (!heroAmbient) return;
  heroAmbient.classList.remove('is-snow');
  const hero = document.getElementById('siteHero');
  const lightweightRain = document.body.classList.contains('tablet-layout') ||
    window.matchMedia('(max-width: 1366px) and (pointer: coarse)').matches;
  let currentColumnCount = 0;
  let visibilityObserver = null;
  let resizeTimer = 0;
  function syncHeroRain() {
    const width = heroAmbient.clientWidth;
    if (!width) return;
    // Touch devices get a lighter version of the same rain treatment because
    // mobile GPUs struggle with hundreds of independently animated text layers.
    const rainColumnCount = lightweightRain
      ? Math.max(24, Math.min(36, Math.round(width / 32)))
      : width >= 1025 ? 108 : Math.max(32, Math.round(108 * width / 1280));
    if (rainColumnCount === currentColumnCount) return;
    currentColumnCount = rainColumnCount;
    heroAmbient.replaceChildren();
    heroAmbient.classList.toggle('is-light-rain', lightweightRain);
    const musicGlyphs = ['♪', '♫', '♩', '♬', '♭', '♮', '♯', '𝄞'];
    for (let index = 0; index < rainColumnCount; index++) {
      const column = document.createElement('div');
      const height = 0.56 + ((Math.sin(index * 1.17 + 0.6) + 1) / 2) * 0.44;
      const density = 0.15 + ((Math.sin(index * 0.81 + 1.4) + 1) / 2) * 0.24;
      const duration = 15 + ((index * 7) % 17) * 0.65;
      const delay = -(((index * 13) % 49) / 3.2);
      const rainRowCount = lightweightRain ? 9 : 22;
      let content = '';

      for (let row = 0; row < rainRowCount; row++) {
        const gate = (index * 11 + row * 7 + index * row) % 13;
        const glyphIndex = (index * 5 + row * 3 + (row * index) % 7) % musicGlyphs.length;
        const glyph = musicGlyphs[glyphIndex];
        const secondGlyph = musicGlyphs[(glyphIndex + index + row + 3) % musicGlyphs.length];
        content += row > 0 && gate < 1 ? '  ' : glyph + (gate % 4 === 0 ? ' ' : secondGlyph);
        content += row === rainRowCount - 1 ? '' : '\n';
      }

      column.className = 'hero-rain-column';
      function makeRainPlane(plane, speedScale, delayOffset) {
        const track = document.createElement('div');
        const sequence = document.createElement('div');
        const repeat = document.createElement('div');
        track.className = 'hero-rain-track hero-rain-plane--' + plane;
        sequence.className = 'hero-rain-run';
        repeat.className = 'hero-rain-run';
        sequence.textContent = content;
        repeat.textContent = content;
        track.style.setProperty('--rain-plane-speed', (duration * speedScale).toFixed(2) + 's');
        track.style.setProperty('--rain-plane-delay', (delay + delayOffset).toFixed(2) + 's');
        track.append(sequence, repeat);
        return track;
      }

      column.style.setProperty('--rain-height', height.toFixed(3));
      column.style.setProperty('--rain-opacity', density.toFixed(3));
      column.style.setProperty('--rain-left', (index / (rainColumnCount - 1) * 98).toFixed(3) + '%');
      column.style.setProperty('--rain-glimpse-duration', (23 + ((index * 11) % 19)).toFixed(1) + 's');
      column.style.setProperty('--rain-glimpse-delay', (-((index * 17.3) % 41)).toFixed(1) + 's');
      if (!lightweightRain) column.appendChild(makeRainPlane('far', 1.28, -2.7));
      column.appendChild(makeRainPlane('main', 1, 0));
      if (!lightweightRain && index % 4 === 1) column.appendChild(makeRainPlane('near', 0.78, -5.1));
      heroAmbient.appendChild(column);
    }
  }
  syncHeroRain();
  const resizeObserver = new ResizeObserver(function () {
    if (!lightweightRain) {
      syncHeroRain();
      return;
    }
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(syncHeroRain, 100);
  });
  resizeObserver.observe(heroAmbient);
  if (hero && 'IntersectionObserver' in window) {
    visibilityObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        hero.classList.toggle('hero-effects-paused', !entry.isIntersecting);
      });
    });
    visibilityObserver.observe(hero);
  }
  window.SRUK.cleanupHeroRain = function () {
    window.clearTimeout(resizeTimer);
    resizeObserver.disconnect();
    visibilityObserver?.disconnect();
    hero?.classList.remove('hero-effects-paused');
    window.SRUK.cleanupHeroRain = null;
  };
};
/* Seasonal hero atmosphere. Snow is selected for 1–26 December (UK time);
   the existing rain effect remains the default for the rest of the year.
   Localhost-only URL controls are available for previewing both effects and
   checking the date boundary without exposing Christmas visuals off-season. */
window.SRUK_initHeroSnow = function initHeroSnow() {
  if (typeof window.SRUK.cleanupHeroSnow === 'function') window.SRUK.cleanupHeroSnow();
  const heroAmbient = document.getElementById('heroAmbientVisualizer');
  if (!heroAmbient) return;

  const hero = document.getElementById('siteHero');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) return;

  heroAmbient.replaceChildren(canvas);
  heroAmbient.classList.add('is-snow');
  heroAmbient.classList.remove('is-light-rain');
  canvas.className = 'hero-snow-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const frameInterval = coarsePointer.matches ? 1000 / 24 : 1000 / 30;
  let flakes = [];
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let lastFrame = 0;
  let animationFrame = 0;
  let visible = true;
  let resizeObserver = null;
  let visibilityObserver = null;

  function makeFlake() {
    const depthRoll = Math.random();
    const depth = depthRoll < 0.42 ? 0 : depthRoll < 0.78 ? 1 : 2;
    const shape = Math.random() < 0.34 ? 'branch' : 'irregular';
    const radius = depth === 0
      ? 0.5 + Math.random() * 0.85
      : depth === 1
        ? 1 + Math.random() * 1.25
        : 1.9 + Math.random() * 1.55;
    const armCount = 5 + Math.floor(Math.random() * 3);
    const fallSpeed = depth === 0
      ? 8 + Math.random() * 9
      : depth === 1
        ? 18 + Math.random() * 18
        : 34 + Math.random() * 30;
    const windRange = depth === 0 ? 12 : depth === 1 ? 30 : 56;
    const motionStyle = Math.floor(Math.random() * 4);
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      radius: radius,
      fallSpeed: fallSpeed,
      sway: 2 + Math.random() * (depth === 0 ? 8 : depth === 1 ? 15 : 22),
      windRange: windRange,
      windVelocity: (Math.random() - 0.5) * windRange * 0.9,
      windTarget: (Math.random() - 0.5) * windRange * 1.5,
      gustCountdown: Math.random() * 2.2,
      gustInterval: motionStyle === 2 ? 0.5 + Math.random() * 1.1 : 1.1 + Math.random() * 3.2,
      gustResponsiveness: 0.8 + Math.random() * 2.2,
      sharedWind: Math.random() * 0.1,
      motionStyle: motionStyle,
      swayRate: 0.3 + Math.random() * 2.1,
      swayPhase: Math.random() * Math.PI * 2,
      flutterRate: 1.2 + Math.random() * 3.2,
      flutterPhase: Math.random() * Math.PI * 2,
      flutterStrength: Math.random() * (depth === 0 ? 3 : depth === 1 ? 8 : 15),
      eddyRate: 0.45 + Math.random() * 0.9,
      eddyStrength: 1 + Math.random() * (depth === 0 ? 4 : depth === 1 ? 9 : 16),
      phase: Math.random() * Math.PI * 2,
      eddyPhase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.2,
      shape: shape,
      arms: Array.from({ length: armCount }, function () {
        return { length: 0.68 + Math.random() * 0.38, branch: 0.28 + Math.random() * 0.32 };
      }),
      outline: Array.from({ length: 8 }, function () { return 0.62 + Math.random() * 0.52; }),
      depth: depth
    };
  }

  function resize() {
    width = heroAmbient.clientWidth;
    height = heroAmbient.clientHeight;
    if (!width || !height) return;
    pixelRatio = Math.min(window.devicePixelRatio || 1, coarsePointer.matches ? 1.2 : 1.5);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const area = width * height;
    const minCount = coarsePointer.matches ? 32 : 48;
    const maxCount = coarsePointer.matches ? 82 : 120;
    const targetCount = Math.max(minCount, Math.min(maxCount, Math.round(area / (coarsePointer.matches ? 11000 : 9000))));
    while (flakes.length < targetCount) flakes.push(makeFlake());
    flakes.length = targetCount;
    flakes.forEach(function (flake) {
      flake.x = Math.min(flake.x, width);
      flake.y = Math.min(flake.y, height);
    });
    renderStatic();
  }

  function renderStatic() {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    flakes.forEach(drawFlake);
  }

  function drawFlake(flake) {
    const opacity = [0.13, 0.24, 0.4][flake.depth];
    const color = 'rgba(236, 243, 250, ' + opacity + ')';
    const radius = flake.radius;
    context.save();
    context.translate(flake.x, flake.y);
    context.rotate(flake.rotation);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.lineWidth = Math.max(0.55, radius * 0.26);

    if (flake.shape === 'branch') {
      context.beginPath();
      flake.arms.forEach(function (arm, index) {
        const angle = index / flake.arms.length * Math.PI * 2;
        const length = radius * arm.length;
        const tipX = Math.cos(angle) * length;
        const tipY = Math.sin(angle) * length;
        const branchStartX = Math.cos(angle) * length * 0.52;
        const branchStartY = Math.sin(angle) * length * 0.52;
        const branchLength = length * arm.branch;
        const branchAngle = 0.72;
        context.moveTo(0, 0);
        context.lineTo(tipX, tipY);
        context.moveTo(branchStartX, branchStartY);
        context.lineTo(
          branchStartX + Math.cos(angle - branchAngle) * branchLength,
          branchStartY + Math.sin(angle - branchAngle) * branchLength
        );
        if (index % 2 === 0) {
          context.moveTo(branchStartX, branchStartY);
          context.lineTo(
            branchStartX + Math.cos(angle + branchAngle) * branchLength * 0.72,
            branchStartY + Math.sin(angle + branchAngle) * branchLength * 0.72
          );
        }
      });
      context.strokeStyle = color;
      context.stroke();
    } else {
      context.beginPath();
      flake.outline.forEach(function (scale, index) {
        const angle = index / flake.outline.length * Math.PI * 2;
        const pointX = Math.cos(angle) * radius * scale;
        const pointY = Math.sin(angle) * radius * scale;
        if (index === 0) context.moveTo(pointX, pointY);
        else context.lineTo(pointX, pointY);
      });
      context.closePath();
      context.fillStyle = color;
      context.fill();
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(radius * 1.1, radius * 0.28);
      context.moveTo(radius * 0.1, radius * -0.15);
      context.lineTo(radius * -0.62, radius * -0.72);
      context.strokeStyle = color;
      context.stroke();
    }
    context.restore();
  }

  function animate(timestamp) {
    animationFrame = 0;
    if (!visible || document.hidden || reducedMotion.matches || !width || !height) return;
    if (lastFrame && timestamp - lastFrame < frameInterval) {
      animationFrame = window.requestAnimationFrame(animate);
      return;
    }
    const delta = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.06) : 0.016;
    lastFrame = timestamp;
    context.clearRect(0, 0, width, height);
    const seconds = timestamp / 1000;
    const breeze = Math.sin(seconds * 0.23) * 0.54 +
      Math.sin(seconds * 0.61 + 1.3) * 0.29 +
      Math.sin(seconds * 1.07 + 2.1) * 0.17;
    flakes.forEach(function (flake) {
      flake.phase += delta * (0.55 + flake.radius * 0.12);
      flake.rotation += flake.spin * delta;
      flake.gustCountdown -= delta;
      if (flake.gustCountdown <= 0) {
        flake.windTarget = (Math.random() - 0.5) * flake.windRange * 2;
        flake.gustCountdown = flake.gustInterval * (0.72 + Math.random() * 0.76);
      }
      const windEase = 1 - Math.exp(-delta * flake.gustResponsiveness);
      flake.windVelocity += (flake.windTarget - flake.windVelocity) * windEase;
      const sway = Math.sin(seconds * flake.swayRate + flake.swayPhase) * flake.sway;
      const flutter = Math.sin(seconds * flake.flutterRate + flake.flutterPhase) * flake.flutterStrength;
      const eddy = Math.sin(seconds * flake.eddyRate + flake.eddyPhase) * flake.eddyStrength;
      let personalWind = flake.windVelocity;
      if (flake.motionStyle === 1) personalWind = flake.windVelocity * 0.45 + sway;
      else if (flake.motionStyle === 2) personalWind = flake.windVelocity * 0.7 + sway * 0.55 + flutter;
      else if (flake.motionStyle === 3) personalWind = flake.windVelocity * 0.35 + sway * 0.7 + eddy + flutter * 0.35;
      const broadBreeze = breeze * flake.windRange * flake.sharedWind;
      const lift = Math.sin(flake.phase * 0.37 + flake.eddyPhase) * 3;
      flake.y += (flake.fallSpeed + lift) * delta;
      flake.x += (personalWind + broadBreeze) * delta;
      if (flake.y - flake.radius > height) {
        flake.y = -flake.radius;
        flake.x = Math.random() * width;
      }
      if (flake.x < -flake.radius * 2) flake.x = width + flake.radius;
      else if (flake.x > width + flake.radius * 2) flake.x = -flake.radius;
      drawFlake(flake);
    });
    animationFrame = window.requestAnimationFrame(animate);
  }

  function syncAnimation() {
    if (reducedMotion.matches) {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      lastFrame = 0;
      renderStatic();
      return;
    }
    if (visible && !document.hidden && !animationFrame) {
      lastFrame = 0;
      animationFrame = window.requestAnimationFrame(animate);
    } else if ((!visible || document.hidden) && animationFrame) {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      lastFrame = 0;
    }
  }

  resize();
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(heroAmbient);
  if (hero && 'IntersectionObserver' in window) {
    visibilityObserver = new IntersectionObserver(function (entries) {
      visible = entries.some(function (entry) { return entry.isIntersecting; });
      hero.classList.toggle('hero-effects-paused', !visible);
      syncAnimation();
    });
    visibilityObserver.observe(hero);
  }
  function onVisibilityChange() { syncAnimation(); }
  document.addEventListener('visibilitychange', onVisibilityChange);
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', syncAnimation);
  else reducedMotion.addListener(syncAnimation);
  syncAnimation();

  window.SRUK.cleanupHeroSnow = function () {
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (reducedMotion.removeEventListener) reducedMotion.removeEventListener('change', syncAnimation);
    else reducedMotion.removeListener(syncAnimation);
    hero?.classList.remove('hero-effects-paused');
    heroAmbient.classList.remove('is-snow');
    heroAmbient.replaceChildren();
    window.SRUK.cleanupHeroSnow = null;
  };
};

window.SRUK_initHeroEffect = function initHeroEffect() {
  if (typeof window.SRUK.cleanupHeroEffect === 'function') window.SRUK.cleanupHeroEffect();
  const heroAmbient = document.getElementById('heroAmbientVisualizer');
  if (!heroAmbient) return;

  const params = new URLSearchParams(window.location.search);
  const isLocalPreview = window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  const clientChristmasPreviewToken = '631bc910d7585b176a5192c602e17f6b091f1ea1db27408725c65055f1be0eff';
  const clientChristmasPreviewExpiresAt = Date.parse('2026-12-27T00:00:00Z');
  const isClientChristmasPreview = params.get('christmas-preview') === clientChristmasPreviewToken &&
    Date.now() < clientChristmasPreviewExpiresAt;
  const forcedEffect = isLocalPreview ? params.get('hero-effect') : null;
  const testDate = isLocalPreview ? params.get('hero-effect-date') : null;
  function getSelectedEffect() {
    if (forcedEffect === 'snow' || forcedEffect === 'rain') return forcedEffect;
    if (isClientChristmasPreview && Date.now() < clientChristmasPreviewExpiresAt) return 'snow';
    let date = new Date();
    if (testDate && /^\d{4}-\d{2}-\d{2}$/.test(testDate)) {
      const parsedTestDate = new Date(testDate + 'T12:00:00Z');
      if (!Number.isNaN(parsedTestDate.getTime())) date = parsedTestDate;
    }
    const dateParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      month: 'numeric',
      day: 'numeric'
    }).formatToParts(date);
    const month = Number(dateParts.find(function (part) { return part.type === 'month'; })?.value);
    const day = Number(dateParts.find(function (part) { return part.type === 'day'; })?.value);
    return month === 12 && day <= 26 ? 'snow' : 'rain';
  }

  let activeEffect = '';
  let dateCheckTimer = 0;
  function syncEffect() {
    const nextEffect = getSelectedEffect();
    const hero = document.getElementById('siteHero');
    const heroImage = document.querySelector('#siteHero .hero-img');
    hero?.classList.toggle('hero-seasonal-snow', nextEffect === 'snow');
    document.body.classList.toggle('seasonal-snow-active', nextEffect === 'snow');
    const hatPreview = new URLSearchParams(window.location.search).get('preview');
    const holidayImage = hatPreview === 'hat-v3'
      ? 'Signature-radio-custom-hero-2-christmas-v3.jpg'
      : hatPreview === 'hat-v4'
        ? 'Signature-radio-custom-hero-2-christmas-v4.jpg'
        : 'Signature-radio-custom-hero-2-christmas-v2.jpg';
    const requestedImage = nextEffect === 'snow'
      ? holidayImage
      : 'Signature-radio-custom-hero-2.jpeg';
    if (heroImage && !heroImage.src.endsWith(requestedImage)) heroImage.src = requestedImage;
    if (nextEffect === activeEffect) return;
    if (typeof window.SRUK.cleanupHeroSnow === 'function') window.SRUK.cleanupHeroSnow();
    if (typeof window.SRUK.cleanupHeroRain === 'function') window.SRUK.cleanupHeroRain();
    activeEffect = nextEffect;
    // Keep both renderers available; only the scheduled effect is initialized.
    if (activeEffect === 'snow') window.SRUK_initHeroSnow();
    else window.SRUK_initHeroRain();
  }

  function onVisibilityChange() { if (!document.hidden) syncEffect(); }
  syncEffect();
  dateCheckTimer = window.setInterval(syncEffect, 60 * 1000);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.SRUK.cleanupHeroEffect = function () {
    window.clearInterval(dateCheckTimer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (typeof window.SRUK.cleanupHeroSnow === 'function') window.SRUK.cleanupHeroSnow();
    if (typeof window.SRUK.cleanupHeroRain === 'function') window.SRUK.cleanupHeroRain();
    activeEffect = '';
    window.SRUK.cleanupHeroEffect = null;
  };
};

window.SRUK_initHeroEffect();

/* ── Live Player ──────────────────────────────────────
   Plays the live Shoutcast stream. Fetches now-playing
   metadata from /api/nowplaying on load and every 30s.
─────────────────────────────────────────────────────── */
(function initPlayer() {
  const btn        = document.getElementById('playerBtn');
  const label      = document.getElementById('playerBtnLabel');
  const audio      = document.getElementById('liveAudio');
  const slider     = document.getElementById('volumeSlider');

  if (!btn || !audio) return;

  const phoneLightQuery = window.matchMedia('(max-width: 767px) and (orientation: portrait)');
  const landscapePhoneQuery = window.matchMedia('(max-width: 767px) and (orientation: landscape), (max-width: 1024px) and (max-height: 520px) and (orientation: landscape)');
  const tabletLayoutVisualizerQuery = window.matchMedia('(min-width: 768px) and (max-width: 1024px), (min-width: 768px) and (max-width: 1366px) and (pointer: coarse), (min-width: 1025px) and (max-width: 1200px) and (max-height: 900px) and (orientation: landscape)');
  const desktopVisualizerQuery = window.matchMedia('(min-width: 768px)');
  const computerVisualizerQuery = window.matchMedia('(min-width: 1025px)');
  let lightweightVisualizer = phoneLightQuery.matches || landscapePhoneQuery.matches || tabletLayoutVisualizerQuery.matches;
  let heroDisplay = null;
  const heroStatusSlot = document.querySelector('.hero-status-slot');
  const heroPlayingContent = document.querySelector('#heroNowPlayingSlot > .hero-playing-content');
  function placeHeroPlayingContent() {
    if (!heroPlayingContent || !heroStatusSlot) return;
    if (heroPlayingContent.parentElement !== heroStatusSlot) heroStatusSlot.appendChild(heroPlayingContent);
  }
  placeHeroPlayingContent();
  let visualizerBars = [];
  let audioContext = null;
  let analyser = null;
  let mediaSource = null;
  let frequencyData = null;
  let animationFrame = 0;
  let silentAnalyserFrames = 0;
  let analyserUnavailable = false;
  let analysisBandCount = 0;
  let smoothedLevels = [];
  let peakLevels = [];
  // Touch devices use the preset waveform: iOS Safari can play this live
  // cross-origin stream while returning zeroed Web Audio analyser samples.
  const USE_REACTIVE_TOUCH_ANALYSER = false;

  function useTabletMuteControl() {
    return document.body.classList.contains('tablet-layout') && !landscapePhoneQuery.matches;
  }
  const audioDebugEnabled = new URLSearchParams(window.location.search).get('audioDebug') === '1';
  let audioDebugPanel = null;
  let lastAudioDebugUpdate = 0;
  let audioDiagnosticStartedAt = 0;
  let audioDiagnosticEvents = [];

  if (audioDebugEnabled) {
    audioDebugPanel = document.createElement('output');
    audioDebugPanel.setAttribute('aria-live', 'polite');
    audioDebugPanel.style.cssText = 'position:fixed;z-index:99999;top:8px;left:8px;right:8px;padding:8px 10px;background:rgba(0,0,0,.92);border:1px solid #c00;color:#fff;font:12px/1.45 monospace;white-space:pre-wrap;pointer-events:none';
    audioDebugPanel.textContent = (!lightweightVisualizer || USE_REACTIVE_TOUCH_ANALYSER)
      ? 'Audio diagnostic: waiting for play'
      : 'Touch preset visualiser active\nReactive analyser preserved and disabled';
    document.body.appendChild(audioDebugPanel);
  }

  function updateAudioDebug(levels) {
    if (!audioDebugPanel) return;
    const now = performance.now();
    if (levels && now - lastAudioDebugUpdate < 500) return;
    lastAudioDebugUpdate = now;
    let peak = 0;
    let total = 0;
    if (levels) {
      levels.forEach(function (value) {
        peak = Math.max(peak, value);
        total += value;
      });
    }
    audioDebugPanel.textContent = [
      'AudioContext: ' + (audioContext ? audioContext.state : 'not created'),
      'Audio: ' + (audio.paused ? 'paused' : 'playing') + ' | readyState ' + audio.readyState + ' | time ' + audio.currentTime.toFixed(1) + 's',
      (!lightweightVisualizer || USE_REACTIVE_TOUCH_ANALYSER)
        ? (levels ? 'Analyser max/avg: ' + peak + '/' + (total / Math.max(1, levels.length)).toFixed(1) + ' of 255' : 'Analyser: waiting for samples')
        : 'Analyser: disabled; touch preset is active',
      'Stream startup (ms): ' + (audioDiagnosticEvents.length ? audioDiagnosticEvents.join(' | ') : 'tap Listen to record'),
      'Network state: ' + audio.networkState + ' | source: ' + (function () {
        try { return new URL(audio.currentSrc || audio.querySelector('source')?.src || '').host || 'not selected'; }
        catch (error) { return 'not selected'; }
      })()
    ].join('\n');
  }

  function recordAudioDiagnostic(eventName) {
    if (!audioDebugPanel || !audioDiagnosticStartedAt) return;
    audioDiagnosticEvents.push(eventName + ' ' + Math.round(performance.now() - audioDiagnosticStartedAt));
    audioDiagnosticEvents = audioDiagnosticEvents.slice(-8);
    updateAudioDebug();
  }

  if (audioDebugEnabled) {
    ['loadstart', 'loadedmetadata', 'loadeddata', 'canplay', 'playing', 'waiting', 'stalled', 'error', 'abort']
      .forEach(function (eventName) {
        audio.addEventListener(eventName, function () { recordAudioDiagnostic(eventName); });
      });
  }

  function initAudioAnalyser() {
    if (!analysisBandCount || analyserUnavailable) return false;
    if (analyser) return true;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;

    try {
      audioContext = new AudioContextClass();
      const nextAnalyser = audioContext.createAnalyser();
      // Lower the noise floor for quieter phone playback and keep the analyser
      // responsive enough to follow the stream's real dynamics.
      nextAnalyser.fftSize = 2048;
      nextAnalyser.minDecibels = -90;
      nextAnalyser.maxDecibels = -12;
      nextAnalyser.smoothingTimeConstant = 0.32;
      const nextSource = audioContext.createMediaElementSource(audio);
      mediaSource = nextSource;
      nextSource.connect(nextAnalyser);
      nextAnalyser.connect(audioContext.destination);
      analyser = nextAnalyser;
      frequencyData = new Uint8Array(analyser.frequencyBinCount);
      audioContext.addEventListener('statechange', function () {
        updateAudioDebug();
        if (audioContext.state === 'running' && !audio.paused) {
          startAudioSpectrum();
        } else if (audioContext.state !== 'running' && animationFrame) {
          stopAudioSpectrum();
        }
      });
      return true;
    } catch (error) {
      // If analysis setup fails after the media source is created, keep audio audible.
      try {
        if (mediaSource && audioContext) {
          mediaSource.disconnect();
          mediaSource.connect(audioContext.destination);
        }
      } catch (disconnectError) {}
      if (audioContext && audioContext.state === 'suspended') audioContext.resume().catch(function () {});
      analyser = null;
      return false;
    }
  }

  function drawAudioSpectrum() {
    if (!analyser || audio.paused || audio.ended) {
      animationFrame = 0;
      return;
    }

    analyser.getByteFrequencyData(frequencyData);
    updateAudioDebug(frequencyData);
    const binCount = frequencyData.length;
    const barCount = smoothedLevels.length;
    let inputPeak = 0;
    const peakDecay = desktopVisualizerQuery.matches ? 0.0065 : 0.018;
    const capPush = desktopVisualizerQuery.matches ? 0.12 : 0;
    const useSoftCompression = computerVisualizerQuery.matches;

    smoothedLevels.forEach(function (_, index) {
      const bar = visualizerBars[index];
      // Map low frequencies near the centre and higher frequencies outward,
      // so bass energy is not concentrated on the left side of the display.
      const minBin = 2;
      const maxBin = Math.max(minBin + 1, Math.floor(binCount * 0.86));
      const leftEdgeRadius = Math.abs((index / barCount) * 2 - 1);
      const rightEdgeRadius = Math.abs(((index + 1) / barCount) * 2 - 1);
      const bandStart = Math.min(leftEdgeRadius, rightEdgeRadius);
      const bandEnd = Math.max(leftEdgeRadius, rightEdgeRadius);
      const start = Math.floor(minBin * Math.pow(maxBin / minBin, bandStart));
      const end = Math.max(start + 1, Math.ceil(minBin * Math.pow(maxBin / minBin, bandEnd)));
      let peak = 0;
      let sum = 0;
      let count = 0;
      for (let bin = start; bin < Math.min(end, binCount); bin++) {
        const magnitude = frequencyData[bin] / 255;
        inputPeak = Math.max(inputPeak, frequencyData[bin]);
        peak = Math.max(peak, magnitude);
        sum += magnitude;
        count++;
      }

      const average = count ? sum / count : 0;
      // On computer-sized displays, avoid clipping one loud frequency bin to
      // full scale. Weight the band mean more heavily, then use a soft curve
      // so quieter playback still produces visible movement.
      const bandEnergy = useSoftCompression
        ? peak * 0.48 + average * 0.52
        : Math.min(1, peak * 0.72 + average * 0.72);
      // A subtle per-bar gain keeps corresponding positions from becoming
      // identical while preserving the centre-out frequency layout.
      const barGain = 0.92 + ((Math.sin(index * 1.618 + 0.83) + 1) / 2) * 0.16;
      const target = useSoftCompression
        ? (0.08 + Math.pow(bandEnergy, 0.72) * 0.72) * barGain
        : (0.1 + Math.pow(bandEnergy, 0.82) * 0.82) * barGain;
      const response = target > smoothedLevels[index] ? 0.62 : 0.24;
      smoothedLevels[index] += (target - smoothedLevels[index]) * response;
      if (smoothedLevels[index] > peakLevels[index]) {
        peakLevels[index] = Math.min(0.98, smoothedLevels[index] + capPush);
      } else {
        peakLevels[index] = Math.max(smoothedLevels[index], peakLevels[index] - peakDecay);
      }
      if (bar) {
        bar.style.setProperty('--wave-level', smoothedLevels[index].toFixed(3));
        const capTop = ((1 - peakLevels[index]) * 50).toFixed(1);
        bar.style.setProperty('--wave-cap-top', capTop + '%');
        bar.style.setProperty('--wave-cap-bottom', (100 - Number(capTop)).toFixed(1) + '%');
      }
    });

    // Some browsers play the cross-origin stream but expose no analyser data.
    // Leave the CSS waveform moving while checking, then stop the empty RAF
    // loop and keep the visual preset if the analyser stays silent.
    if (inputPeak <= 1) {
      silentAnalyserFrames++;
      if (silentAnalyserFrames >= 75) {
        analyserUnavailable = true;
        stopAudioSpectrum();
        updateAudioDebug(frequencyData);
        return;
      }
    } else {
      silentAnalyserFrames = 0;
      if (heroDisplay) heroDisplay.classList.add('is-analysis-active');
    }

    animationFrame = window.requestAnimationFrame(drawAudioSpectrum);
  }

  function startAudioSpectrum() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!analyser || audioContext.state !== 'running') return;
    silentAnalyserFrames = 0;
    if (!animationFrame) animationFrame = window.requestAnimationFrame(drawAudioSpectrum);
  }

  function stopAudioSpectrum() {
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    if (heroDisplay) heroDisplay.classList.remove('is-analysis-active');
    visualizerBars.forEach(function (bar) {
      bar.style.removeProperty('--wave-level');
      bar.style.removeProperty('--wave-cap-top');
      bar.style.removeProperty('--wave-cap-bottom');
    });
    for (let index = 0; index < smoothedLevels.length; index++) {
      smoothedLevels[index] = 0.12;
      peakLevels[index] = 0.12;
    }
  }

  function setPlayIcon() {
    const svg = btn.querySelector('svg');
    if (!svg) return;
    svg.innerHTML = '<polygon points="5,3 19,12 5,21" fill="currentColor"/>';
  }

  function setPauseIcon() {
    const svg = btn.querySelector('svg');
    if (!svg) return;
    svg.innerHTML = '<rect x="5" y="3" width="4" height="18" fill="currentColor"/><rect x="15" y="3" width="4" height="18" fill="currentColor"/>';
  }

  const trackEl = document.getElementById('playerTrackA');
  const showEl = document.getElementById('playerShowA');
  const trackWrap = trackEl ? trackEl.closest('.player-track-wrap') : null;
  let displayedTrack = trackEl ? (trackEl.getAttribute('aria-label') || trackEl.textContent.trim()) : '';

  function renderTrackTicker(text) {
    if (!trackEl || !trackWrap) return;

    const firstCopy = document.createElement('span');
    const duplicateCopy = document.createElement('span');
    firstCopy.className = 'player-track-copy';
    duplicateCopy.className = 'player-track-copy player-track-copy--duplicate';
    duplicateCopy.setAttribute('aria-hidden', 'true');
    firstCopy.textContent = text;
    duplicateCopy.textContent = text;
    trackEl.classList.remove('is-overflowing');
    trackEl.style.removeProperty('--player-track-offset');
    trackEl.style.removeProperty('--player-track-duration');
    trackEl.replaceChildren(firstCopy, duplicateCopy);
    trackEl.setAttribute('aria-label', text);

    const copyWidth = firstCopy.getBoundingClientRect().width;
    if (copyWidth <= trackWrap.clientWidth + 1) return;

    const gap = parseFloat(window.getComputedStyle(trackEl).columnGap) || 32;
    const distance = copyWidth + gap;
    trackEl.style.setProperty('--player-track-offset', (-distance).toFixed(1) + 'px');
    trackEl.style.setProperty('--player-track-duration', Math.max(8, distance / 34).toFixed(1) + 's');
    trackEl.classList.add('is-overflowing');
  }

  if (trackEl && displayedTrack) renderTrackTicker(displayedTrack);

  if (trackWrap && 'ResizeObserver' in window) {
    const trackResizeObserver = new ResizeObserver(function () { renderTrackTicker(displayedTrack); });
    trackResizeObserver.observe(trackWrap);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { renderTrackTicker(displayedTrack); });
  } else if (trackWrap) {
    window.addEventListener('resize', function () { renderTrackTicker(displayedTrack); });
  }

  function setTrackText(text) {
    if (!trackEl) return;
    const nextText = text || 'Signature Radio UK';
    if (nextText === displayedTrack) return;

    displayedTrack = nextText;
    trackEl.title = nextText;
    renderTrackTicker(nextText);
  }

  function updatePlayerDisplay(data) {
    if (!trackEl) return;

    const track     = data.track || (data.track === null ? 'Live stream' : data.title) || 'Signature Radio UK';
    const show      = data.show      || null;
    const presenter = data.presenter || null;
    const showLine = show
      ? (presenter && presenter !== show ? presenter + ' \u2014 ' + show : show)
      : '';

    setTrackText(track);
    if (showEl) {
      showEl.textContent = showLine;
      showEl.hidden = !showLine;
    }
  }

  // Fetch now-playing metadata and update the player track display
  function fetchNowPlaying() {
    fetch('/api/nowplaying')
      .then(function (res) {
        if (!res.ok) throw new Error('nowplaying fetch failed');
        return res.json();
      })
      .then(updatePlayerDisplay)
      .catch(function () {
        // Keep existing display on failure
      });
  }

  // Poll on load and every 30 seconds; track titles stay visible while show info has its own line.
  fetchNowPlaying();
  setInterval(fetchNowPlaying, 30000);

  let playing = !audio.paused;
  let streamIsActive = !audio.paused;
  let isStarting = false;
  let playAttempt = 0;
  let recoveryTimer = 0;
  let stalledTimer = 0;
  let recoveryAttempts = 0;
  const MAX_STREAM_RECOVERY_ATTEMPTS = 5;
  const heroArtistName = document.getElementById('heroArtistName');
  const playerStatusLabel = document.querySelector('.player-label');
  function setPlayerStatusLabel(isLoading) {
    if (playerStatusLabel) playerStatusLabel.textContent = isLoading ? 'LOADING' : 'NOW PLAYING';
  }
  const featuredArtists = [
    'Sanchez',
    'Angie Stone',
    'Stevie Wonder',
    'Michael Jackson',
    'Shaun Escoffery',
    'Whitney Houston',
    'Jocelyn Brown',
    'Cornell CC Carter',
    'A Tribe Called Quest'
  ];
  let featuredArtistIndex = 0;

  function clearStreamRecoveryTimers() {
    if (recoveryTimer) window.clearTimeout(recoveryTimer);
    if (stalledTimer) window.clearTimeout(stalledTimer);
    recoveryTimer = 0;
    stalledTimer = 0;
  }

  function finishStreamRecovery() {
    if (!streamIsActive) return;
    clearStreamRecoveryTimers();
    recoveryAttempts = 0;
    isStarting = false;
    playing = true;
    setPlayerStatusLabel(false);
    heroDisplay?.classList.remove('is-connecting');
    if (useTabletMuteControl() && audio.muted) {
      label.textContent = 'PLAY';
      btn.setAttribute('aria-label', 'Play live stream');
      setPlayIcon();
      if (heroDisplay) returnArtistPanel();
    } else {
      label.textContent = 'PAUSE';
      btn.setAttribute('aria-label', 'Pause live stream');
      setPauseIcon();
      heroDisplay?.classList.add('is-playing');
    }
    btn.removeAttribute('aria-busy');
    updateAudioDebug();
  }

  function giveUpStreamRecovery() {
    streamIsActive = false;
    playing = false;
    clearStreamRecoveryTimers();
    cancelVolumeFade();
    audio.pause();
    audio.muted = false;
    audio.volume = preferredVolume;
    setPlayerStatusLabel(false);
    heroDisplay?.classList.remove('is-connecting');
    stopAudioSpectrum();
    if (heroDisplay) returnArtistPanel();
    label.textContent = 'LISTEN';
    btn.setAttribute('aria-label', 'Play live stream');
    btn.removeAttribute('aria-busy');
    setPlayIcon();
    updateAudioDebug();
  }

  function scheduleStreamRecovery(delay) {
    if (!streamIsActive || recoveryTimer) return;
    if (recoveryAttempts >= MAX_STREAM_RECOVERY_ATTEMPTS) {
      giveUpStreamRecovery();
      return;
    }
    setPlayerStatusLabel(true);
    heroDisplay?.classList.add('is-connecting');
    btn.setAttribute('aria-busy', 'true');
    recoveryTimer = window.setTimeout(function () {
      recoveryTimer = 0;
      if (!streamIsActive) return;
      recoveryAttempts++;
      try {
        audio.load();
        const request = audio.play();
        if (request && typeof request.then === 'function') {
          request.then(finishStreamRecovery).catch(function () {
            scheduleStreamRecovery(Math.min(1000 * Math.pow(2, recoveryAttempts), 8000));
          });
        }
      } catch (error) {
        scheduleStreamRecovery(Math.min(1000 * Math.pow(2, recoveryAttempts), 8000));
      }
    }, delay);
  }

  audio.addEventListener('playing', finishStreamRecovery);
  audio.addEventListener('error', function () {
    if (streamIsActive) {
      scheduleStreamRecovery(Math.min(800 * Math.pow(2, recoveryAttempts), 6400));
      return;
    }
    isStarting = false;
    playAttempt++;
    setPlayerStatusLabel(false);
    heroDisplay?.classList.remove('is-connecting');
    cancelVolumeFade();
    audio.volume = preferredVolume;
    audio.muted = false;
    playing = false;
    stopAudioSpectrum();
    if (heroDisplay) returnArtistPanel();
    label.textContent = 'LISTEN';
    btn.removeAttribute('aria-busy');
    btn.setAttribute('aria-label', 'Play live stream');
    setPlayIcon();
  });
  audio.addEventListener('ended', function () {
    if (streamIsActive) scheduleStreamRecovery(500);
  });
  audio.addEventListener('stalled', function () {
    if (!streamIsActive || audio.paused || stalledTimer) return;
    stalledTimer = window.setTimeout(function () {
      stalledTimer = 0;
      if (streamIsActive && !audio.paused) scheduleStreamRecovery(0);
    }, 10000);
  });
  audio.addEventListener('waiting', function () {
    if (!streamIsActive || audio.paused || stalledTimer) return;
    stalledTimer = window.setTimeout(function () {
      stalledTimer = 0;
      if (streamIsActive && !audio.paused) scheduleStreamRecovery(0);
    }, 12000);
  });

  function setTouchWavePreset() {
    if (!lightweightVisualizer || !visualizerBars.length) return;
    visualizerBars.forEach(function (bar, index) {
      const broad = (Math.sin(index * 0.173 + 0.41) + 1) / 2;
      const cluster = (Math.sin(index * 0.437 + 1.83) + 1) / 2;
      const grain = (Math.sin(index * 1.117 + 0.92) + 1) / 2;
      const transient = Math.pow(Math.max(0, Math.sin(index * 0.293 + 0.67)), 9) * 0.18;
      const floor = 0.12 + grain * 0.16;
      const peak = Math.min(0.96, 0.22 + broad * 0.28 + cluster * 0.24 + grain * 0.18 + transient);
      const middle = floor + (peak - floor) * (0.56 + grain * 0.22);
      const speed = 1.18 + ((Math.sin(index * 0.337 + 2.1) + 1) / 2) * 1.12;
      const delay = -((Math.sin(index * 0.719 + 0.5) + 1) * 1.6);
      bar.style.setProperty('--wave-preset-floor', floor.toFixed(3));
      bar.style.setProperty('--wave-preset-middle', middle.toFixed(3));
      bar.style.setProperty('--wave-preset-peak', peak.toFixed(3));
      bar.style.setProperty('--wave-preset-speed', speed.toFixed(2) + 's');
      bar.style.setProperty('--wave-preset-delay', delay.toFixed(2) + 's');
    });
  }

  function bindHeroVisualizer() {
    const nextHeroDisplay = document.getElementById('heroNowPlayingSlot');
    const useLightweightVisualizer = phoneLightQuery.matches || landscapePhoneQuery.matches || tabletLayoutVisualizerQuery.matches;
    if (nextHeroDisplay === heroDisplay && useLightweightVisualizer === lightweightVisualizer) return;
    if (animationFrame) stopAudioSpectrum();

    heroDisplay = nextHeroDisplay;
    lightweightVisualizer = useLightweightVisualizer;
    const allBars = heroDisplay
      ? Array.from(heroDisplay.querySelectorAll('.hero-waveform span'))
      : [];
    const waveform = heroDisplay?.querySelector('.hero-waveform');
    waveform?.classList.toggle('hero-waveform--reduced', lightweightVisualizer);
    visualizerBars = lightweightVisualizer
      ? allBars.filter(function (_, index) { return index % 3 !== 0; })
      : allBars;
    const loadingCycle = 1.25;
    visualizerBars.forEach(function (bar, index) {
      const phase = index / Math.max(1, visualizerBars.length);
      bar.style.setProperty('--wave-load-delay', (-phase * loadingCycle).toFixed(3) + 's');
    });
    analysisBandCount = visualizerBars.length;
    smoothedLevels = Array.from({ length: analysisBandCount }, function () { return 0.12; });
    peakLevels = Array.from({ length: analysisBandCount }, function () { return 0.12; });
    setTouchWavePreset();

    if (heroDisplay && !audio.paused && !audio.muted) {
      heroDisplay.classList.add('is-playing');
      if (!lightweightVisualizer && analyser && audioContext?.state === 'running') startAudioSpectrum();
    }
  }

  bindHeroVisualizer();
  window.SRUK = window.SRUK || {};
  window.SRUK.refreshPlayerHero = bindHeroVisualizer;
  let visualizerRefreshFrame = 0;
  function refreshHeroVisualizerForDisplay() {
    if (visualizerRefreshFrame) window.cancelAnimationFrame(visualizerRefreshFrame);
    visualizerRefreshFrame = window.requestAnimationFrame(function () {
      visualizerRefreshFrame = 0;
      bindHeroVisualizer();
    });
  }
  [phoneLightQuery, landscapePhoneQuery, tabletLayoutVisualizerQuery].forEach(function (query) {
    if (query.addEventListener) query.addEventListener('change', refreshHeroVisualizerForDisplay);
    else query.addListener(refreshHeroVisualizerForDisplay);
  });

  function rotateFeaturedArtist() {
    if (!heroArtistName || playing || document.visibilityState === 'hidden') return;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      featuredArtistIndex = (featuredArtistIndex + 1) % featuredArtists.length;
      heroArtistName.textContent = featuredArtists[featuredArtistIndex];
      return;
    }

    heroArtistName.classList.add('is-changing');
    window.setTimeout(function () {
      if (playing) {
        heroArtistName.classList.remove('is-changing');
        return;
      }
      featuredArtistIndex = (featuredArtistIndex + 1) % featuredArtists.length;
      heroArtistName.textContent = featuredArtists[featuredArtistIndex];
      window.requestAnimationFrame(function () {
        heroArtistName.classList.remove('is-changing');
      });
    }, 420);
  }

  if (heroArtistName) window.setInterval(rotateFeaturedArtist, 3600);

  let preferredVolume = audio.volume;
  let volumeFadeFrame = 0;
  let volumeFadeToken = 0;

  function cancelVolumeFade() {
    volumeFadeToken++;
    if (volumeFadeFrame) window.cancelAnimationFrame(volumeFadeFrame);
    volumeFadeFrame = 0;
  }

  function fadeAudioTo(targetVolume, duration, onComplete) {
    cancelVolumeFade();
    const token = volumeFadeToken;
    const startVolume = audio.volume;
    const startedAt = performance.now();
    const target = Math.max(0, Math.min(1, targetVolume));

    function step(now) {
      if (token !== volumeFadeToken) return;
      const progress = Math.min(1, (now - startedAt) / duration);
      const easedProgress = progress * progress * (3 - 2 * progress);
      audio.volume = startVolume + (target - startVolume) * easedProgress;

      if (progress < 1) {
        volumeFadeFrame = window.requestAnimationFrame(step);
      } else {
        volumeFadeFrame = 0;
        if (onComplete) onComplete();
      }
    }

    volumeFadeFrame = window.requestAnimationFrame(step);
  }

  let artistReturnTimer = 0;
  function clearArtistReturn() {
    if (artistReturnTimer) window.clearTimeout(artistReturnTimer);
    artistReturnTimer = 0;
    if (heroDisplay) heroDisplay.classList.remove('is-returning');
  }

  function returnArtistPanel() {
    if (!heroDisplay) return;
    if (artistReturnTimer) window.clearTimeout(artistReturnTimer);
    artistReturnTimer = 0;
    if (!phoneLightQuery.matches) {
      heroDisplay.classList.remove('is-playing', 'is-returning');
      return;
    }
    // Change states together so CSS never paints the panel at its resting point
    // between the exit and entrance animations.
    heroDisplay.classList.remove('is-playing');
    heroDisplay.classList.add('is-returning');
    artistReturnTimer = window.setTimeout(clearArtistReturn, 1050);
  }

  btn.addEventListener('click', function () {
    if (isStarting) {
      isStarting = false;
      playAttempt++;
      streamIsActive = false;
      clearStreamRecoveryTimers();
      audio.pause();
      audio.volume = preferredVolume;
      setPlayerStatusLabel(false);
      heroDisplay?.classList.remove('is-connecting');
      label.textContent = 'LISTEN';
      btn.setAttribute('aria-label', 'Play live stream');
      btn.removeAttribute('aria-busy');
      setPlayIcon();
      stopAudioSpectrum();
      if (heroDisplay) returnArtistPanel();
      return;
    }

    if (!playing) {
      clearArtistReturn();
      audioDiagnosticStartedAt = performance.now();
      audioDiagnosticEvents = ['tap 0'];
      updateAudioDebug();
      isStarting = true;
      const thisAttempt = ++playAttempt;
      const wasPaused = audio.paused;
      preferredVolume = slider ? parseFloat(slider.value) : preferredVolume;
      if (wasPaused) {
        audio.volume = 0;
        audio.muted = false;
      }
      const canAnalyze = (!lightweightVisualizer || USE_REACTIVE_TOUCH_ANALYSER) && initAudioAnalyser();
      const contextReady = canAnalyze
        ? (audioContext.state === 'running'
          ? Promise.resolve(true)
          : audioContext.resume().then(function () { return true; }).catch(function () { return false; }))
        : Promise.resolve(false);
      label.textContent = 'LOADING';
      btn.setAttribute('aria-label', 'Connecting to live stream');
      btn.setAttribute('aria-busy', 'true');
      setPlayerStatusLabel(true);
      heroDisplay?.classList.add('is-connecting');

      function finishPlaybackStart() {
        if (!isStarting || thisAttempt !== playAttempt) return;
        isStarting = false;
        playing = true;
        streamIsActive = true;
        recoveryAttempts = 0;
        clearStreamRecoveryTimers();
        fadeAudioTo(preferredVolume, 420);
        setPlayerStatusLabel(false);
        if (heroDisplay) {
          clearArtistReturn();
          heroDisplay.classList.remove('is-connecting');
          heroDisplay.classList.add('is-playing');
        }
        contextReady.then(function (ready) {
          if (playing && canAnalyze && ready) startAudioSpectrum();
        });
        updateAudioDebug();
        btn.removeAttribute('aria-busy');
        label.textContent = 'PAUSE';
        btn.setAttribute('aria-label', 'Pause live stream');
        setPauseIcon();
      }

      audio.addEventListener('playing', finishPlaybackStart, { once: true });
      const playbackRequest = audio.play();
      updateAudioDebug();
      playbackRequest.then(finishPlaybackStart).catch(function () {
        if (!isStarting || thisAttempt !== playAttempt) return;
        isStarting = false;
        setPlayerStatusLabel(false);
        heroDisplay?.classList.remove('is-connecting');
        cancelVolumeFade();
        audio.volume = preferredVolume;
        stopAudioSpectrum();
        btn.removeAttribute('aria-busy');
        label.textContent = 'ERROR';
        updateAudioDebug();
      });
    } else if (useTabletMuteControl()) {
      // Keep the radio connection warm on tablets so a later unmute is instant.
      audio.muted = !audio.muted;
      label.textContent = audio.muted ? 'PLAY' : 'PAUSE';
      btn.setAttribute('aria-label', audio.muted ? 'Play live stream' : 'Pause live stream');
      if (audio.muted) {
        setPlayIcon();
        stopAudioSpectrum();
        if (heroDisplay) returnArtistPanel();
      } else {
        setPauseIcon();
        if (heroDisplay) heroDisplay.classList.add('is-playing');
      }
    } else {
      playing = false;
      streamIsActive = false;
      clearStreamRecoveryTimers();
      stopAudioSpectrum();
      if (heroDisplay) returnArtistPanel();
      label.textContent = 'LISTEN';
      btn.setAttribute('aria-label', 'Play live stream');
      setPlayIcon();
      fadeAudioTo(0, 360, function () {
        audio.pause();
        audio.volume = preferredVolume;
      });
    }
  });

  // Volume slider
  if (slider) {
    // Restore last saved volume
    const saved = parseFloat(localStorage.getItem('sruk_volume'));
    if (!isNaN(saved)) {
      preferredVolume = saved;
      audio.volume = saved;
      slider.value = saved;
    }

    slider.addEventListener('input', function () {
      preferredVolume = parseFloat(slider.value);
      audio.volume = preferredVolume;
      localStorage.setItem('sruk_volume', slider.value);
    });
  }
})();

/* ── Featured event details ───────────────────────── */
(function initFeaturedEventDetails() {
  const openButton = document.getElementById('featuredEventDetailsOpen');
  const dialog = document.getElementById('featuredEventDetails');
  if (!openButton || !dialog || dialog.dataset.eventsBound === 'true') return;
  dialog.dataset.eventsBound = 'true';

  const closeButton = dialog.querySelector('.featured-event-dialog-close');
  const map = dialog.querySelector('.featured-event-map');
  let closeTimer = 0;

  function closeWithTransition() {
    if (!dialog.open || closeTimer) return;
    dialog.classList.remove('is-visible');
    const duration = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320;
    if (!duration) {
      dialog.close();
      return;
    }
    closeTimer = window.setTimeout(function () {
      closeTimer = 0;
      dialog.close();
    }, duration);
  }

  openButton.addEventListener('click', function () {
    if (closeTimer) {
      window.clearTimeout(closeTimer);
      closeTimer = 0;
    }
    if (map && !map.src) map.src = map.dataset.src;
    dialog.classList.remove('is-visible');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    window.requestAnimationFrame(function () {
      if (dialog.open) dialog.classList.add('is-visible');
    });
  });

  closeButton?.addEventListener('click', function () {
    closeWithTransition();
  });

  dialog.addEventListener('cancel', function (event) {
    event.preventDefault();
    closeWithTransition();
  });

  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) closeWithTransition();
  });

  dialog.addEventListener('close', function () {
    dialog.classList.remove('is-visible');
  });
})();
