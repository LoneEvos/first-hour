// Movement that CSS can't do alone. Nothing here touches the page until it is called.
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let frame = 0;

/**
 * Opening a row closes another one, which pushes the page around. Keep the pressed row where
 * it is. If what it opens doesn't fit below, move it up just enough, at most to the bar.
 * Someone who scrolls takes over at once.
 */
export function settle(details) {
  cancelAnimationFrame(frame);
  const row = details.firstElementChild;
  const top = () => row.getBoundingClientRect().top;
  const from = top();
  let start;
  const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
  const move = (now) => {
    start ??= now;
    const time = Math.min(1, (now - start) / 300);
    const height = [...details.children].reduce((sum, child) => sum + child.offsetHeight, 0);
    const to = details.open ? Math.max(bar, Math.min(from, innerHeight - height - 16)) : from;
    const eased = still() ? 1 : 1 - (1 - time) ** 4;
    scrollBy({ top: top() - (from + (to - from) * eased), behavior: "instant" });
    if (time < 1) frame = requestAnimationFrame(move);
  };
  frame = requestAnimationFrame(move);
  for (const type of ["wheel", "touchmove"]) addEventListener(type, () => cancelAnimationFrame(frame), { once: true, passive: true });
}

/** Let a closed dialog fade out, then remove it. */
export async function leave(dialog) {
  await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
  dialog.remove();
}
