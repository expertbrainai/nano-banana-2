/* ============================================
   NANO BANANA — Scroll-Driven Canvas Engine
   ============================================ */

(function () {
  "use strict";

  const FRAME_COUNT = 290;
  const FRAME_SPEED = 1.8;
  const IMAGE_SCALE = 0.92;

  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const canvasWrap = document.getElementById("canvas-wrap");
  const scrollContainer = document.getElementById("scroll-container");
  const heroSection = document.getElementById("hero");
  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loader-bar");
  const loaderPercent = document.getElementById("loader-percent");
  const header = document.getElementById("site-header");
  const marquee = document.getElementById("marquee");
  const darkOverlay = document.getElementById("dark-overlay");

  const frames = [];
  let currentFrame = -1;
  let bgColor = "#FFFFFF";

  // ---- Utility ----
  function framePath(i) {
    return `frames/frame_${String(i).padStart(4, "0")}.jpg`;
  }

  function sampleBgColor(img) {
    const small = document.createElement("canvas");
    small.width = 4;
    small.height = 4;
    const sCtx = small.getContext("2d");
    sCtx.drawImage(img, 0, 0, 4, 4);
    const d = sCtx.getImageData(0, 0, 1, 1).data;
    return `rgb(${d[0]},${d[1]},${d[2]})`;
  }

  // ---- Canvas Resize (uses container dimensions) ----
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvasWrap.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (currentFrame >= 0) drawFrame(currentFrame);
  }

  // ---- Draw Frame ----
  function drawFrame(index) {
    const img = frames[index];
    if (!img) return;
    const rect = canvasWrap.getBoundingClientRect();
    const cw = rect.width;
    const ch = rect.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.min(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) / 2;
    const dy = (ch - dh) / 2;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const dpr = window.devicePixelRatio || 1;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    ctx.drawImage(img, dx, dy, dw, dh);
  }

  // ---- Preloader ----
  function preloadFrames() {
    return new Promise((resolve) => {
      let loaded = 0;

      for (let i = 1; i <= FRAME_COUNT; i++) {
        const img = new Image();
        img.src = framePath(i);
        img.onload = () => {
          frames[i - 1] = img;
          loaded++;
          const pct = Math.round((loaded / FRAME_COUNT) * 100);
          loaderBar.style.width = pct + "%";
          loaderPercent.textContent = pct + "%";

          // Sample bg color periodically
          if (loaded % 60 === 0 || loaded === 1) {
            bgColor = sampleBgColor(img);
          }

          if (loaded === FRAME_COUNT) {
            resolve();
          }
        };
        img.onerror = () => {
          loaded++;
          if (loaded === FRAME_COUNT) resolve();
        };
      }
    });
  }

  // ---- Lenis Smooth Scroll ----
  function initLenis() {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    return lenis;
  }

  // ---- Hero Word Animation ----
  function animateHero() {
    const words = heroSection.querySelectorAll(".hero-heading span");
    gsap.to(words, {
      y: 0,
      opacity: 1,
      stagger: 0.08,
      duration: 1.0,
      ease: "power3.out",
      delay: 0.3,
    });
  }

  // ---- Hero Circle-Wipe Transition ----
  function initHeroTransition() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        // Hero fades out
        heroSection.style.opacity = Math.max(0, 1 - p * 18);
        // Canvas reveals via circle — needs ~85% to fully reveal with border-radius
        const wipeProgress = Math.min(1, Math.max(0, (p - 0.005) / 0.06));
        const radius = wipeProgress * 85;
        canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;
      },
    });
  }

  // ---- Frame Scroll Binding ----
  function initFrameScroll() {
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const accelerated = Math.min(self.progress * FRAME_SPEED, 1);
        const index = Math.min(
          Math.floor(accelerated * FRAME_COUNT),
          FRAME_COUNT - 1
        );
        if (index !== currentFrame) {
          currentFrame = index;
          requestAnimationFrame(() => drawFrame(currentFrame));
        }
      },
    });
  }

  // ---- Section Animations ----
  function initSections() {
    const sections = document.querySelectorAll(".scroll-section");
    const containerHeight = scrollContainer.offsetHeight;

    sections.forEach((section) => {
      const enter = parseFloat(section.dataset.enter) / 100;
      const leave = parseFloat(section.dataset.leave) / 100;
      const type = section.dataset.animation;
      const persist = section.dataset.persist === "true";
      const mid = (enter + leave) / 2;

      // Position at midpoint
      section.style.top = mid * containerHeight + "px";
      section.style.transform = "translateY(-50%)";

      const children = section.querySelectorAll(
        ".section-label, .section-heading, .section-body, .section-note, .cta-button, .stat, .stat-number, .benefit-list li"
      );

      const tl = gsap.timeline({ paused: true });

      switch (type) {
        case "fade-up":
          tl.from(children, {
            y: 50,
            opacity: 0,
            stagger: 0.12,
            duration: 0.9,
            ease: "power3.out",
          });
          break;
        case "slide-left":
          tl.from(children, {
            x: -80,
            opacity: 0,
            stagger: 0.14,
            duration: 0.9,
            ease: "power3.out",
          });
          break;
        case "slide-right":
          tl.from(children, {
            x: 80,
            opacity: 0,
            stagger: 0.14,
            duration: 0.9,
            ease: "power3.out",
          });
          break;
        case "scale-up":
          tl.from(children, {
            scale: 0.85,
            opacity: 0,
            stagger: 0.12,
            duration: 1.0,
            ease: "power2.out",
          });
          break;
        case "stagger-up":
          tl.from(children, {
            y: 60,
            opacity: 0,
            stagger: 0.15,
            duration: 0.8,
            ease: "power3.out",
          });
          break;
        case "clip-reveal":
          tl.from(children, {
            clipPath: "inset(100% 0 0 0)",
            opacity: 0,
            stagger: 0.15,
            duration: 1.2,
            ease: "power4.inOut",
          });
          break;
        default:
          tl.from(children, {
            y: 40,
            opacity: 0,
            stagger: 0.12,
            duration: 0.9,
            ease: "power3.out",
          });
      }

      // ScrollTrigger for section visibility
      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: false,
        onUpdate: (self) => {
          const p = self.progress;
          const fadeIn = 0.03;
          const fadeOut = 0.03;

          let opacity = 0;
          if (p >= enter && p <= leave) {
            // Fade in
            if (p < enter + fadeIn) {
              opacity = (p - enter) / fadeIn;
            }
            // Full
            else if (p <= leave - fadeOut) {
              opacity = 1;
            }
            // Fade out (unless persist)
            else if (!persist) {
              opacity = (leave - p) / fadeOut;
            } else {
              opacity = 1;
            }
          } else if (persist && p > leave) {
            opacity = 1;
          }

          section.style.opacity = opacity;
          if (opacity > 0) {
            section.classList.add("active");
          } else {
            section.classList.remove("active");
          }

          // Play timeline when section becomes visible
          if (opacity > 0.3 && tl.progress() === 0) {
            tl.play();
          }
          if (opacity === 0 && tl.progress() === 1 && !persist) {
            tl.reverse();
          }
        },
      });
    });
  }

  // ---- Counter Animations ----
  function initCounters() {
    document.querySelectorAll(".stat-number").forEach((el) => {
      const target = parseFloat(el.dataset.value);
      const decimals = parseInt(el.dataset.decimals || "0");

      ScrollTrigger.create({
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const section = el.closest(".scroll-section");
          if (section && parseFloat(section.style.opacity) > 0.5) {
            if (!el._counted) {
              el._counted = true;
              gsap.to(el, {
                textContent: target,
                duration: 2,
                ease: "power1.out",
                snap: { textContent: decimals === 0 ? 1 : 0.1 },
                onUpdate: function () {
                  const val = parseFloat(el.textContent);
                  el.textContent = decimals === 0 ? Math.round(val) : val.toFixed(decimals);
                },
              });
            }
          }
        },
      });
    });
  }

  // ---- Marquee ----
  function initMarquee() {
    const speed = parseFloat(marquee.dataset.scrollSpeed) || -30;
    const marqueeText = marquee.querySelector(".marquee-text");

    gsap.to(marqueeText, {
      xPercent: speed,
      ease: "none",
      scrollTrigger: {
        trigger: scrollContainer,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
      },
    });

    // Fade marquee in/out
    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        let opacity = 0;
        if (p > 0.15 && p < 0.85) {
          if (p < 0.2) opacity = (p - 0.15) / 0.05;
          else if (p > 0.8) opacity = (0.85 - p) / 0.05;
          else opacity = 1;
        }
        marquee.style.opacity = opacity;
      },
    });
  }

  // ---- Dark Overlay (for stats — covers V1→V2 transition) ----
  function initDarkOverlay() {
    const enter = 0.36;
    const leave = 0.54;
    const fadeRange = 0.04;

    ScrollTrigger.create({
      trigger: scrollContainer,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        let opacity = 0;
        if (p >= enter - fadeRange && p <= enter) {
          opacity = ((p - (enter - fadeRange)) / fadeRange) * 0.9;
        } else if (p > enter && p < leave) {
          opacity = 0.9;
        } else if (p >= leave && p <= leave + fadeRange) {
          opacity = 0.9 * (1 - (p - leave) / fadeRange);
        }
        darkOverlay.style.opacity = opacity;
      },
    });
  }

  // ---- Ghost Nav ----
  function initGhostNav() {
    let lastScroll = 0;
    let ticking = false;

    window.addEventListener("scroll", () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const current = window.scrollY;
          if (current < lastScroll && current > 200) {
            header.classList.add("visible");
          } else {
            header.classList.remove("visible");
          }
          lastScroll = current;
          ticking = false;
        });
        ticking = true;
      }
    });
  }

  // ---- Init ----
  async function init() {
    gsap.registerPlugin(ScrollTrigger);
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    await preloadFrames();

    // Draw first frame
    currentFrame = 0;
    drawFrame(0);

    // Hide loader
    loader.classList.add("hidden");

    // Start Lenis
    initLenis();

    // Animate hero
    animateHero();

    // Setup all scroll-driven features
    initHeroTransition();
    initFrameScroll();
    initSections();
    initCounters();
    initMarquee();
    initDarkOverlay();
    initGhostNav();
  }

  // Wait for DOM
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
