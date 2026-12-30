// Browser: scrolls to a setting on the page a search opened and lights its row up for a moment.
import { openFolds } from '@components/cards/fold';

const TRIES = 20;
const EVERY_MS = 200;

function visibleText(name: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('[dir="auto"]')].find(
    el =>
      el.textContent?.trim() === name &&
      !el.closest('nav, [role=listbox]') &&
      el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility !== 'hidden',
  );
}

/** The largest part around the name that is still one row. */
function rowOf(el: HTMLElement): HTMLElement {
  let row = el;
  while (row.parentElement && row.parentElement.offsetHeight <= 130)
    row = row.parentElement;
  return row;
}

/** The page may still be loading: looks for a few seconds. */
export function showSetting(name: string, color: string, tries = TRIES) {
  openFolds();
  const text = visibleText(name);
  if (!text) {
    if (tries > 0)
      setTimeout(() => showSetting(name, color, tries - 1), EVERY_MS);
    return;
  }
  const row = rowOf(text);
  row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const lit = { boxShadow: `0 0 0 2px ${color}`, borderRadius: '10px' };
  row.animate(
    [
      lit,
      { ...lit, offset: 0.4 },
      { boxShadow: '0 0 0 2px transparent', borderRadius: '10px' },
    ],
    { duration: 2500, easing: 'ease' },
  );
}
