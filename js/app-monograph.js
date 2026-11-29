/* Progressive enhancement for N1GHT CHXN9 app monograph pages:
   1. 1px champagne reading-depth progress line
   2. Active chapter scroll-spy for the sticky editorial rail
   3. Accessible darkroom screenshot lightbox with Escape + focus return */

(() => {
  const progressBar = document.getElementById('read-progress');
  const railLinks = Array.from(document.querySelectorAll('.app-rail__list a[href^="#"]'));
  const sections = railLinks
    .map((link) => {
      const id = link.getAttribute('href')?.slice(1);
      return id ? document.getElementById(id) : null;
    })
    .filter(Boolean);

  /* ---------- Reading progress hairline ---------- */
  if (progressBar) {
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const scheduleProgress = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', scheduleProgress, { passive: true });
    window.addEventListener('resize', scheduleProgress, { passive: true });
  }

  /* ---------- Chapter scroll-spy ---------- */
  if (railLinks.length > 0 && sections.length > 0) {
    const setActive = (id) => {
      for (const link of railLinks) {
        const isMatch = link.getAttribute('href') === `#${id}`;
        link.classList.toggle('is-active', isMatch);
        if (isMatch) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      }
    };

    setActive(sections[0].id);

    if ('IntersectionObserver' in window) {
      const visible = new Set();
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              visible.add(entry.target.id);
            } else {
              visible.delete(entry.target.id);
            }
          }
          if (visible.size > 0) {
            const firstVisible = sections.find((sec) => visible.has(sec.id));
            if (firstVisible) setActive(firstVisible.id);
          }
        },
        { rootMargin: '-18% 0px -62% 0px', threshold: 0 }
      );

      for (const sec of sections) observer.observe(sec);
    }

    for (const link of railLinks) {
      link.addEventListener('click', () => {
        const id = link.getAttribute('href')?.slice(1);
        if (id) setActive(id);
      });
    }
  }

  /* ---------- Screenshot darkroom lightbox ---------- */
  const trigger = document.getElementById('device-zoom-trigger');
  const dialog = document.getElementById('device-lightbox');
  const closeBtn = dialog?.querySelector('[data-close-lightbox]');

  if (trigger && dialog && typeof dialog.showModal === 'function') {
    let lastFocus = null;

    const openLightbox = () => {
      const current = document.activeElement;
      lastFocus = current && current !== document.body ? current : trigger;
      dialog.showModal();
      closeBtn?.focus();
    };

    const closeLightbox = () => {
      if (dialog.open) dialog.close();
    };

    trigger.addEventListener('click', openLightbox);
    closeBtn?.addEventListener('click', closeLightbox);

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeLightbox();
    });

    dialog.addEventListener('close', () => {
      if (lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus();
      }
    });
  }
})();
