// Browser: open a web page in a new tab.
export function openUrl(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer');
}
