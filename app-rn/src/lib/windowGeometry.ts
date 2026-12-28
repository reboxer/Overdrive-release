// Shared: an app's window on the cluster, in cluster pixels (ProjectionBoundsGeometry).

/** Left, top, right, bottom: in cluster pixels, or as parts of its width and height. */
export type Window = [number, number, number, number];
export type Panel = [width: number, height: number];
export type PresetWindow = 'full' | 'left' | 'right' | 'center';

export const PRESETS: PresetWindow[] = ['full', 'left', 'right', 'center'];

/** The smallest window the cluster takes. */
const MIN = 200;
const CENTER = 0.6;
/** A window this close to a preset (of the cluster's size) counts as it. */
const MATCH = 0.02;

const between = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);

/** Inside the cluster and not too small; with an aspect, the largest such window of that shape. */
function clamp(
  [l, t, r, b]: Window,
  [pw, ph]: Panel,
  aspect: number | null,
): Window {
  let w = between(r - l, Math.min(MIN, pw), pw);
  let h = between(b - t, Math.min(MIN, ph), ph);
  if (aspect) {
    w = Math.max(1, Math.min(w, Math.round(ph * aspect)));
    h = between(Math.round(w / aspect), 1, ph);
    w = between(Math.round(h * aspect), 1, pw);
  }
  const left = between(l, 0, pw - w);
  const top = between(t, 0, ph - h);
  return [left, top, left + w, top + h];
}

export function presetWindow(which: PresetWindow, panel: Panel): Window {
  const [pw, ph] = panel;
  const half = Math.trunc(pw / 2);
  const w = Math.round(pw * CENTER);
  const h = Math.round(ph * CENTER);
  const l = Math.trunc((pw - w) / 2);
  const t = Math.trunc((ph - h) / 2);
  const at: Record<PresetWindow, Window> = {
    full: [0, 0, pw, ph],
    left: [0, 0, half, ph],
    right: [half, 0, pw, ph],
    center: [l, t, l + w, t + h],
  };
  return clamp(at[which], panel, null);
}

/** The window in a new shape, from the same corner and as wide where it fits. */
export function refit(at: Window, aspect: number, panel: Panel): Window {
  const [pw, ph] = panel;
  let w = at[2] - at[0];
  let h = Math.round(w / aspect);
  if (h > ph) {
    h = ph;
    w = Math.round(h * aspect);
  }
  if (w > pw) {
    w = pw;
    h = Math.round(w / aspect);
  }
  return clamp([at[0], at[1], at[0] + w, at[1] + h], panel, aspect);
}

export const toParts = ([l, t, r, b]: Window, [pw, ph]: Panel): Window => [
  l / pw,
  t / ph,
  r / pw,
  b / ph,
];

export const fromParts = (
  [l, t, r, b]: Window,
  panel: Panel,
  aspect: number | null,
): Window =>
  clamp(
    [
      Math.round(l * panel[0]),
      Math.round(t * panel[1]),
      Math.round(r * panel[0]),
      Math.round(b * panel[1]),
    ],
    panel,
    aspect,
  );

export const sameWindow = (a: Window, b: Window) =>
  a.every((v, i) => v === b[i]);

/** The preset a window (as parts) is, or null for one the driver shaped. */
export const matchPreset = (parts: Window, panel: Panel) =>
  PRESETS.find(which =>
    toParts(presetWindow(which, panel), panel).every(
      (v, i) => Math.abs(v - parts[i]) < MATCH,
    ),
  ) ?? null;
