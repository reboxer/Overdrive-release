// Browser: with screenshot privacy on, blurs every text that holds an address, a position or an e-mail (core.js
// BYD.screenshotPrivacy).
const PRIVATE = [
  /(^|[^\d])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?::\d{1,5})?(?!\d)/,
  /(^|[^\d.])[+-]?(?:\d{1,2}|1[0-7]\d|180)\.\d{3,}\s*[,;/]\s*[+-]?(?:\d{1,2}|1[0-7]\d|180)\.\d{3,}(?![\d.])/,
  /\b(?:lat(?:itude)?|lon(?:gitude)?|lng)\s*[:=]\s*[+-]?\d{1,3}\.\d{3,}/i,
  /\b(?:https?|wss?):\/\/\S+/i,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
];
const BLUR = 'blur(14px) brightness(.42) contrast(.45) saturate(.25)';

const blurred = new Set<HTMLElement>();
let watch: MutationObserver | undefined;
let waiting = 0;

const isPrivate = (text: string) => PRIVATE.some(p => p.test(text));

function hide(el: HTMLElement | null) {
  if (!el || blurred.has(el)) return;
  el.style.filter = BLUR;
  blurred.add(el);
}

function show(el: HTMLElement) {
  el.style.filter = '';
  blurred.delete(el);
}

function scan() {
  waiting = 0;
  for (const el of blurred) {
    const text = el instanceof HTMLInputElement ? el.value : el.textContent;
    if (!el.isConnected || !isPrivate(text ?? '')) show(el);
  }
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode())
    if (isPrivate(texts.currentNode.nodeValue ?? ''))
      hide(texts.currentNode.parentElement);
  for (const field of document.querySelectorAll('input, textarea')) {
    const { value } = field as HTMLInputElement;
    if (isPrivate(value)) hide(field as HTMLElement);
  }
}

const soon = () => {
  waiting ||= requestAnimationFrame(scan);
};

export function hidePrivateText(on: boolean) {
  watch?.disconnect();
  watch = undefined;
  document.removeEventListener('input', soon);
  if (!on) return blurred.forEach(show);
  watch = new MutationObserver(soon);
  watch.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  document.addEventListener('input', soon);
  soon();
}
