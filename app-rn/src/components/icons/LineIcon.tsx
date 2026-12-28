// Shared: a line icon of the web look: one of Lucide's (icons/lucide), or our own drawing where it has none.
import React from 'react';
import { parse, SvgAst, type JsxAST } from 'react-native-svg';

interface Look {
  size: number;
  color: string;
  strokeWidth?: number;
}

/** A Lucide icon, or inner SVG markup on a 24x24 grid as the web pages write their icons. */
export type LineArt = React.ComponentType<Look> | string;

interface Props extends Look {
  icon: LineArt;
}

/** Each drawing is parsed once: long lists repeat the same few. */
const parsed = new Map<string, JsxAST | null>();

function ast(xml: string): JsxAST | null {
  let tree = parsed.get(xml);
  if (tree === undefined) {
    tree = parse(xml);
    parsed.set(xml, tree);
  }
  return tree;
}

export default function LineIcon({
  icon: Art,
  strokeWidth = 2,
  ...look
}: Props) {
  if (typeof Art !== 'string')
    return <Art strokeWidth={strokeWidth} {...look} />;
  const { size, color } = look;
  const xml =
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" ` +
    `stroke-linecap="round" stroke-linejoin="round">${Art}</svg>`;
  return (
    <SvgAst ast={ast(xml)} override={{ width: size, height: size, color }} />
  );
}
