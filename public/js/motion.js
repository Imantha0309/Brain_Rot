import { reducedMotion } from './util.js';

export const MOTION = Object.freeze({
  fast: 150,
  normal: 200,
  slow: 250,
  ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
});

export function playViewEnter(node) {
  if (!node || reducedMotion() || !node.animate) return;
  node.animate(
    [
      { opacity: 0.55, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ],
    { duration: MOTION.normal, easing: MOTION.ease },
  );
}

export function pulse(node, className = 'is-pulsing', duration = 420) {
  if (!node || reducedMotion()) return;
  node.classList.remove(className);
  requestAnimationFrame(() => {
    node.classList.add(className);
    setTimeout(() => node.classList.remove(className), duration);
  });
}

export function animateProgress(root) {
  if (!root) return;
  root.querySelectorAll('[data-progress-value]').forEach((node) => {
    const value = node.dataset.progressValue;
    if (value == null) return;
    const property = node.dataset.progressProperty || 'height';
    const unit = node.dataset.progressUnit ?? '%';
    const target = `${value}${unit}`;
    if (reducedMotion()) {
      node.style[property] = target;
      return;
    }
    node.style[property] = property === 'height' || property === 'width'
      ? '0%'
      : (node.dataset.progressStart || target);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      node.style[property] = target;
    }));
  });
}

export function tweenNumber(node, target, duration = MOTION.normal) {
  if (!node) return;
  const numeric = Number(target);
  if (!Number.isFinite(numeric) || reducedMotion()) {
    node.textContent = String(target);
    return;
  }
  const decimals = (String(target).split('.')[1] || '').length;
  const start = performance.now();
  const step = (time) => {
    const ratio = Math.min(1, (time - start) / duration);
    const eased = 1 - Math.pow(1 - ratio, 3);
    node.textContent = (numeric * eased).toFixed(decimals);
    if (ratio < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
