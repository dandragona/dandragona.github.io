import { createBlochField } from './bloch-field.js';

/**
 * Starts the Bloch-sphere backdrop inside a `Backdrop.astro` element.
 *
 * @param {HTMLElement} root
 * @param {{center: [number, number], onFrame?: Function}} options
 */
export function mountBackdrop(root, { center, onFrame }) {
  const [cool, hot] = root.querySelectorAll('.blob');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const field = createBlochField(root.querySelector('canvas'), {
    theme: document.documentElement.dataset.theme,
    still: reducedMotion.matches,
    center,
    onFrame(frame) {
      const { focus, width, height, clock } = frame;
      const dx = focus.x - width / 2;
      const dy = focus.y - height / 2;
      // The two color clouds drift slowly and lean toward the focus.
      const place = (el, x, y, lean) => {
        el.style.transform = `translate3d(${width * x + dx * lean}px, ${height * y + dy * lean}px, 0)`;
      };
      place(cool, 0.26 + 0.05 * Math.sin(clock * 0.17), 0.7 + 0.06 * Math.cos(clock * 0.13), 0.22);
      place(hot, 0.76 + 0.05 * Math.cos(clock * 0.15), 0.26 + 0.06 * Math.sin(clock * 0.19), 0.14);
      onFrame?.(frame);
    },
  });

  reducedMotion.addEventListener('change', () => field.setStill(reducedMotion.matches));
  document.addEventListener('themechange', () =>
    field.setTheme(document.documentElement.dataset.theme));

  window.addEventListener('pointermove', (event) => field.movePointer(event.clientX, event.clientY), {
    passive: true,
  });
  document.documentElement.addEventListener('pointerleave', () => field.releasePointer());
  // A finger has no hover position, so the state goes back to drifting.
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (event) => {
      if (event.pointerType !== 'mouse') field.releasePointer();
    });
  }

  return field;
}
