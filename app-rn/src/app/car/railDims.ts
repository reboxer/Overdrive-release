// The car rail's sizes, from res/values/revamp_shell.xml and dimens_overdrive.xml (dp).
export const railDims = {
  compact: 80,
  expanded: 216,
  /** How far a finger can pull it past its open and compact width. */
  stretchAbove: 24,
  stretchBelow: 12,
  brandHeight: 52,
  brandInset: 24,
  markWidth: 74,
  markHeight: 20,
  markCompactScale: 0.75,
  rowHeight: 56,
  footerRowHeight: 48,
  plateInsetH: 12,
  plateInsetV: 2,
  plateRadius: 12,
  contentInset: 28,
  labelGap: 16,
  sectionHeight: 28,
  sectionRuleWidth: 24,
  sectionLabelBottom: 6,
  icon: 24,
  /** The list's fading edge. */
  fade: 24,
} as const;
