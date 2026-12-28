/** Reads a typed amount, with a decimal comma or point; anything else is 0. */
export const amount = (text: string) =>
  Math.max(0, parseFloat(text.replace(',', '.')) || 0);
