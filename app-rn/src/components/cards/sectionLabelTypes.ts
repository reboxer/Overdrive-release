export interface SectionLabelProps {
  title: string;
  /** A line under the title (browser). */
  sub?: string;
  /** The browser's smaller, muted heading for a block inside a section. */
  minor?: boolean;
  /** Under a card that keeps its own space below it (car). */
  under?: boolean;
}
