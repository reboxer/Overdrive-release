// Shared: finding a text by what is typed.

/** Without capitals and accents: "bat" finds "Bật". */
export const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

/** Every word is somewhere in it, in any order. */
export function matches(text: string, query: string): boolean {
  const inText = plain(text);
  return plain(query)
    .split(/\s+/)
    .every(word => inText.includes(word));
}
