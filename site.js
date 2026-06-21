'use strict';

// Skip all animation for users who prefer reduced motion.
// Content is visible by default via CSS, so no fallback needed here.
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {

  // Signal to CSS that JS is active — elements marked .fade-up can now start hidden.
  document.documentElement.classList.add('js-scroll');

  // Assign staggered transition delays to gig cards so they appear one by one.
  document.querySelectorAll('.gig-card').forEach((card, i) => {
    card.style.setProperty('--delay', `${i * 0.09}s`);
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('fade-up--visible');
          observer.unobserve(entry.target); // animate each element once only
        }
      });
    },
    {
      threshold: 0.1,
      rootMargin: '0px 0px -30px 0px', // trigger slightly before element reaches bottom of viewport
    }
  );

  document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));
}
