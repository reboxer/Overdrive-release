// Browser: the release notes the update dialogs show.
import { tr } from '@i18n/useT';

/** Builds whose published notes can be missing or say nothing: the app has its own for them. */
const BUNDLED: Record<string, string> = {
  '63.4.1': 'update.release_63_4_1',
  '64.0': 'update.release_64_0',
};
const NUMBER =
  /^(?:(?:alpha|braveheart|debug|prod|beta)-)?v?(\d+\.\d+(?:\.\d+)?)$/i;

export function highlights(version: string, published = ''): string {
  const notes = published.trim();
  const number = NUMBER.exec(version)?.[1] ?? '';
  const own = BUNDLED[number];
  const empty = [
    '',
    `Braveheart (latest) — v${number}`,
    `Alpha v${number}`,
    'Bug fixes and improvements.',
  ];
  return own && empty.includes(notes) ? tr(own) : notes;
}

/** The first lines that say something, without their Markdown marks. */
export function firstLines(text: string, count: number): string {
  return text
    .split('\n')
    .map(line =>
      line
        .trim()
        .replace(/^#+\s*/, '')
        .replace(/^[-*]\s*/, '• '),
    )
    .filter(Boolean)
    .slice(0, count)
    .join('\n');
}
