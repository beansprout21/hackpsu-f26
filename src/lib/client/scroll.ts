// Scroll helpers for in-page view switches (plan tabs, compare tabs).
// Rule: when the reader switches views while scrolled into the old content, bring the new content's top
// into view just below the sticky chrome. When the top is already visible, don't move the page.

// Height of the sticky site header (SiteHeader: top-0, 4.5rem). Kept in one place.
export const HEADER_PX = 72;

/** Scroll so `el`'s top sits `offset` px below the viewport top, but only if it is currently above that line. */
export function revealTop(el: Element | null, offset: number): boolean {
  if (!el) return false;
  const top = el.getBoundingClientRect().top;
  if (top >= offset - 1) return false;
  window.scrollTo({ top: Math.max(0, window.scrollY + top - offset), behavior: "auto" });
  return true;
}

/** Run after the next layout (two frames), so a just-swapped panel has its real height. */
export function afterLayout(fn: () => void): () => void {
  let inner = 0;
  const outer = requestAnimationFrame(() => {
    inner = requestAnimationFrame(fn);
  });
  return () => {
    cancelAnimationFrame(outer);
    cancelAnimationFrame(inner);
  };
}
