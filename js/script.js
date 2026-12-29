(() => {
  "use strict";

  const body = document.body;
  const header = document.querySelector("#site-header");
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#primary-nav");
  const navLinks = [...document.querySelectorAll(".primary-nav a")];
  const ambientVideos = [
    ...document.querySelectorAll(".hero-video, .drone-video, .jiujitsu-video"),
  ];
  const videoControls = [...document.querySelectorAll("[data-video-target]")];
  const year = document.querySelector("#year");
  const lightbox = document.querySelector(".lightbox");
  const lightboxImage = lightbox?.querySelector("img");
  const lightboxClose = lightbox?.querySelector(".lightbox-close");
  const galleryToggle = document.querySelector(".gallery-toggle");
  const galleryExtras = [...document.querySelectorAll(".gallery-extra")];
  const english = document.documentElement.lang.startsWith("en");
  const words = english
    ? {open: "Open menu", close: "Close menu", play: "Play", pause: "Pause",
       paused: "Paused", playing: "Playing", more: "Show more photos",
       less: "Show fewer photos", photo: "Photo of Academia Workout"}
    : {open: "Abrir menu", close: "Fechar menu", play: "Reproduzir", pause: "Pausar",
       paused: "Em pausa", playing: "Em reprodução", more: "Ver mais fotografias",
       less: "Ver menos fotografias", photo: "Fotografia da Academia Workout"};
  const counterFormat = new Intl.NumberFormat(english ? "en-GB" : "pt-PT");

  if (year) year.textContent = new Date().getFullYear();

  // Both pages share section IDs. Never copy arbitrary query strings to the other language.
  const languageLink = document.querySelector(".language-switch a");
  const syncFragment = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (languageLink) languageLink.hash = target?.id || "";
    if (!target?.matches(".questions-list details")) return;
    target.open = true;
    target.querySelector("summary")?.focus({preventScroll: true});
  };
  window.addEventListener("hashchange", syncFragment);
  // Keep the last question the visitor opened when switching languages.
  document.querySelectorAll(".questions-list details[id]").forEach((question) => {
    question.addEventListener("toggle", () => {
      if (!languageLink) return;
      if (question.open) languageLink.hash = question.id;
      else if (languageLink.hash === "#" + question.id) languageLink.hash = "perguntas";
    });
  });
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", () => {
      if (link.hash === location.hash) syncFragment();
    });
  });
  syncFragment();

  // Avoid covering the visible WhatsApp buttons with the fixed mobile link.
  const mobileWhatsApp = document.querySelector(".mobile-whatsapp");
  if (mobileWhatsApp && "IntersectionObserver" in window) {
    const visibleContactLinks = new Set();
    const contactObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visibleContactLinks.add(entry.target);
        else visibleContactLinks.delete(entry.target);
      });
      mobileWhatsApp.classList.toggle(
        "is-suppressed",
        visibleContactLinks.size > 0,
      );
    });

    document
      .querySelectorAll(
        'main a[href^="https://wa.me/"], .questions-list, .training-options',
      )
      .forEach((link) => contactObserver.observe(link));
  }

  const loadVideoPoster = (video, rect) => {
    if (!video.dataset?.poster) return;
    const ratio = Number(video.dataset.posterRatio || 1);
    const requiredWidth = Math.max(rect.width, rect.height * ratio) *
      (window.devicePixelRatio || 1);
    const poster = requiredWidth <= 768 && video.dataset.posterSmall
      ? video.dataset.posterSmall : video.dataset.poster;
    if (video.dataset.loadedPoster === poster) return;
    video.dataset.loadedPoster = poster;
    const image = new Image();
    // Keep the small original-image preview until its sharp replacement is ready.
    image.onload = () => { video.poster = poster; };
    image.onerror = () => { delete video.dataset.loadedPoster; };
    image.src = poster;
  };

  const loadVideoSource = (video) => {
    const deferredSources = [...video.querySelectorAll("source[data-src]")];
    if (deferredSources.length === 0) return;

    deferredSources.forEach((source) => {
      source.src = source.dataset.src;
      source.removeAttribute("data-src");
    });
    video.load();
  };

  const mobileMenu = window.matchMedia("(max-width: 820px)");
  const menuBackground = new Set();
  const brand = header?.querySelector(".brand");
  const setMenuState = (open, focusDestination) => {
    if (!menuButton || !nav) return;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? words.close : words.open);
    nav.classList.toggle("open", open);
    nav.inert = mobileMenu.matches && !open;
    body.classList.toggle("menu-open", open);
    if (open) {
      document.querySelectorAll(".skip-link, main, footer, #analytics-consent").forEach((element) => {
        if (element.inert) return;
        menuBackground.add(element);
        element.inert = true;
      });
      nav.scrollTop = 0;
    } else {
      menuBackground.forEach((element) => { element.inert = false; });
      menuBackground.clear();
    }
    focusDestination?.focus({preventScroll: true});
  };

  if (nav) nav.inert = mobileMenu.matches;
  if (nav && menuButton) mobileMenu.addEventListener("change", () => {
    const active = document.activeElement;
    const destination = mobileMenu.matches && nav?.contains(active) ? menuButton :
      !mobileMenu.matches && active === menuButton ? navLinks[0] : null;
    setMenuState(false, destination);
  });
  menuButton?.addEventListener("click", (event) => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    setMenuState(!isOpen, isOpen ? menuButton : event.detail === 0 ? navLinks[0] : null);
  });

  header?.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (body.classList.contains("menu-open")) setMenuState(false, document.getElementById(link.hash.slice(1)));
  });

  document.addEventListener("keydown", (event) => {
    if (!body.classList.contains("menu-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setMenuState(false, menuButton);
    } else if (event.key === "Tab") {
      const last = navLinks[navLinks.length - 1];
      if (event.shiftKey && document.activeElement === brand) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        brand?.focus();
      }
    }
  });

  let lastScrollY = null;
  let scrollTicking = false;

  const updateHeader = (currentScrollY) => {
    header?.classList.toggle("scrolled", currentScrollY > 24);

    if (!body.classList.contains("menu-open") && currentScrollY > 500) {
      header?.classList.toggle("hidden", lastScrollY !== null && currentScrollY > lastScrollY + 8);
    } else {
      header?.classList.remove("hidden");
    }

    lastScrollY = currentScrollY;
    scrollTicking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!scrollTicking) {
        window.requestAnimationFrame(() => updateHeader(window.scrollY));
        scrollTicking = true;
      }
    },
    { passive: true },
  );
  if ("IntersectionObserver" in window) {
    const initialPosition = new IntersectionObserver(([entry], observer) => {
      if (lastScrollY === null) updateHeader(Math.max(0, -entry.boundingClientRect.top));
      observer.disconnect();
    });
    initialPosition.observe(body);
  } else {
    window.requestAnimationFrame(() => updateHeader(window.scrollY));
  }

  const updateVideoControl = (control, video) => {
    const label = control.querySelector(".video-control-label");
    const isPaused = video.paused;

    const action = isPaused ? words.play : words.pause;
    control.dataset.paused = String(isPaused);
    control.setAttribute("aria-label", action + " " + control.dataset.videoLabel);
    control.setAttribute("aria-description", isPaused ? words.paused : words.playing);
    if (label) label.textContent = action;
  };

  videoControls.forEach((control) => {
    const selector = control.dataset.videoTarget;
    const video = selector ? document.querySelector(selector) : null;
    if (!video) return;

    updateVideoControl(control, video);

    control.addEventListener("click", async () => {
      try {
        if (video.paused) {
          loadVideoSource(video);
          await video.play();
        } else {
          video.pause();
        }
        updateVideoControl(control, video);
      } catch (error) {
        console.warn("O navegador bloqueou a reprodução do vídeo.", error);
      }
    });

    video.addEventListener("play", () => updateVideoControl(control, video));
    video.addEventListener("pause", () => updateVideoControl(control, video));
  });

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) ambientVideos.forEach((video) => video.pause());

  const lazyVideos = [...document.querySelectorAll("[data-lazy-video]")];
  const loadAndPlayVideo = async (video) => {
    loadVideoSource(video);
    try {
      await video.play();
    } catch (error) {
      console.warn("O navegador bloqueou a reprodução do vídeo.", error);
    }
  };

  // Let the initial content, poster, fonts and consent render before the large
  // background video uses the connection. Keep the original video and playback.
  const heroVideo = document.querySelector(".hero-video");
  if (heroVideo && !prefersReducedMotion) {
    const startHero = () => window.requestAnimationFrame(() => {
      // A second frame leaves an opportunity to paint the loaded page first.
      window.requestAnimationFrame(() => {
        if (heroVideo.querySelector("source[data-src]")) loadAndPlayVideo(heroVideo);
      });
    });
    if (document.readyState === "complete") startHero();
    else window.addEventListener("load", startHero, { once: true });
  }

  if ("IntersectionObserver" in window) {
    const videoObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          loadVideoPoster(entry.target, entry.boundingClientRect);
          if (!prefersReducedMotion && entry.target.querySelector("source[data-src]")) loadAndPlayVideo(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "100px 0px", threshold: 0 },
    );
    lazyVideos.forEach((video) => videoObserver.observe(video));
  } else {
    lazyVideos.forEach((video) => {
      loadVideoPoster(video, video.getBoundingClientRect());
      if (!prefersReducedMotion) loadAndPlayVideo(video);
    });
  }

  const revealItems = document.querySelectorAll(".reveal");
  let revealObserver;
  const showRevealItems = () => {
    revealItems.forEach((item) => {
      item.classList.remove("is-reveal-pending");
      item.classList.add("is-visible");
    });
    try {
      revealObserver?.disconnect();
    } catch {
      // Content stays visible even if an observer implementation fails.
    }
  };

  if (typeof window.IntersectionObserver === "function" && !prefersReducedMotion) {
    try {
      revealObserver = new IntersectionObserver(
        (entries, observer) => {
          try {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.remove("is-reveal-pending");
                entry.target.classList.add("is-visible");
                observer.unobserve(entry.target);
              }
            });
          } catch {
            showRevealItems();
          }
        },
        { threshold: 0.13, rootMargin: "0px 0px -4%" },
      );

      // Keep the HTML visible until every item is successfully observed.
      revealItems.forEach((item) => revealObserver.observe(item));
      revealItems.forEach((item) => {
        if (!item.classList.contains("is-visible")) {
          item.classList.add("is-reveal-pending");
        }
      });
    } catch {
      showRevealItems();
    }
  } else {
    showRevealItems();
  }

  const counters = document.querySelectorAll(".counter");
  const animateCounter = (element) => {
    const target = Number(element.dataset.target || 0);
    const duration = 1100;
    const start = performance.now();

    const step = (time) => {
      const progress = Math.min((time - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = counterFormat.format(Math.floor(target * eased));
      if (progress < 1) window.requestAnimationFrame(step);
    };

    window.requestAnimationFrame(step);
  };

  if ("IntersectionObserver" in window && !prefersReducedMotion) {
    const counterObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.65 },
    );

    counters.forEach((counter) => counterObserver.observe(counter));
  } else {
    counters.forEach((counter) => {
      counter.textContent = counterFormat.format(Number(counter.dataset.target || 0));
    });
  }

  const sections = [...document.querySelectorAll("main section[id]")];
  if ("IntersectionObserver" in window) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const activeId = entry.target.id;
          navLinks.forEach((link) => {
            if (link.pathname !== location.pathname || link.getAttribute("aria-current") === "page") return;
            const current = link.hash === `#${activeId}`;
            link.classList.toggle("active", current);
            if (current) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-35% 0px -55%", threshold: 0 },
    );

    sections.forEach((section) => sectionObserver.observe(section));
  }

  const setGalleryState = (expanded) => {
    if (!galleryToggle) return;

    galleryToggle.setAttribute("aria-expanded", String(expanded));
    galleryToggle.textContent = expanded ? words.less : words.more;

    galleryExtras.forEach((item) => {
      if (expanded) {
        item.hidden = false;
        window.requestAnimationFrame(() => item.classList.add("is-visible"));
      } else {
        item.classList.remove("is-visible");
        item.hidden = true;
      }
    });
  };

  if (galleryToggle) {
    const galleryActions = galleryToggle.closest(".gallery-actions");

    if (galleryExtras.length === 0) {
      if (galleryActions) galleryActions.hidden = true;
    } else {
      setGalleryState(false);
      galleryToggle.addEventListener("click", (event) => {
        const expanded = galleryToggle.getAttribute("aria-expanded") === "true";
        setGalleryState(!expanded);
        if (!expanded && event.detail === 0) galleryExtras[0].focus();
      });
    }
  }

  document.querySelectorAll(".gallery-item").forEach((item) => {
    item.addEventListener("click", () => {
      if (!lightbox || !lightboxImage) return;
      // Reuse the matching gallery image on small screens. Keep the original for large displays.
      const photo = item.querySelector("img");
      const compact = window.matchMedia("(max-width: 820px)").matches;
      lightboxImage.src = compact && photo?.src
        ? (photo.currentSrc || photo.src) : item.dataset.full || photo?.src || "";
      lightboxImage.alt = item.dataset.alt || words.photo;
      lightbox.showModal();
      body.classList.add("lightbox-open");
    });
  });

  lightboxClose?.addEventListener("click", () => lightbox?.close());
  lightbox?.addEventListener("click", (event) => {
    if (event.target !== lightbox) return;
    const rect = lightbox.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!inside) lightbox.close();
  });
  lightbox?.addEventListener("close", () => {
    // A queued close event can arrive after the next photo has already opened.
    if (lightbox.open) return;
    body.classList.remove("lightbox-open");
    lightboxImage?.removeAttribute("src");
  });
})();
