/** A group from an Android vector drawable, with its transform in SVG syntax. */
interface IconGroup {
  g: string;
  nodes: IconNode[];
}

/** A path from an Android vector drawable; colours are replaced by the icon's single tint. */
interface IconPath {
  d: string;
  fill?: 1;
  stroke?: 1;
  sw?: number;
  cap?: 'butt' | 'round' | 'square';
  join?: 'miter' | 'round' | 'bevel';
  evenOdd?: 1;
  fa?: number;
}

export type IconNode = IconGroup | IconPath;

export interface IconData {
  vw: number;
  vh: number;
  nodes: IconNode[];
}
