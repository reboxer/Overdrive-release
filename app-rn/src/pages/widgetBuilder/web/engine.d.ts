// Browser: what engine.js offers the builder.
export interface Layer {
  type: string;
  name?: string;
  [prop: string]: unknown;
}
export interface WidgetDoc {
  format?: number;
  name?: string;
  about?: string;
  size?: string;
  layers: Layer[];
}
export type Look = 'night' | 'day';
export interface Units {
  distance: 'km' | 'mi';
  tyre: 'bar' | 'psi' | 'kpa';
}
export type Readings = Record<string, unknown>;
/** A parsed expression. */
export type Node = { readonly expression: unique symbol };
/** How shown text is written; never stored. */
export interface Shown {
  mark?: string;
  unitLabel?: (unit: string) => string;
}

export class ExprError extends Error {
  code: string;
  arg: unknown;
}

export interface LayerType {
  label: string;
  /** Draws the car or the road from connected readings. */
  object?: boolean;
  /** Property → its kind: geo, num, col, txt, bool, motion, weight, align, shape, path, parts, enum:a,b. */
  props: Record<string, string>;
  defaults: Omit<Layer, 'type'>;
}

export interface BuiltLayer {
  src: Layer;
  type: string;
  props: Record<string, { bound?: boolean; node?: Node }>;
  errors: Record<string, ExprError>;
  /** What each property comes to with the readings bound last. */
  vals: Record<string, unknown>;
  /** Set for a kind this version doesn't know. */
  error?: string;
  /** Animates on its own. */
  loop?: boolean;
  editorHidden?: boolean;
}

export class Widget {
  constructor(doc: WidgetDoc, opts?: { theme?: Look; px?: number });
  w: number;
  h: number;
  layers: BuiltLayer[];
  env: {
    driving: boolean;
    reduceMotion: boolean;
    stale: boolean;
    units: Units;
    mark: string;
    unitLabel: ((unit: string) => string) | null;
  };
  springsMoving: boolean;
  /** The least time between two frames while only a loop moves. */
  readonly minFrameMs: number;
  seed(samples: { t: number; data: Readings }[]): void;
  bind(data: Readings, animate: boolean): void;
  /** True while anything still moves. */
  step(dt: number): boolean;
  draw(ctx: CanvasRenderingContext2D, t: number): void;
  bounds(
    layer: BuiltLayer,
    ctx: CanvasRenderingContext2D,
  ): [number, number, number, number];
  visible(layer: BuiltLayer): boolean;
  names(): string[];
  signals(): string[];
  mqttChannels(): string[];
  /** A text property as it is shown. */
  str(layer: BuiltLayer, key: string): string;
  lookup(name: string): unknown;
  loopRunning(): boolean;
  hasActiveLoop(): boolean;
}

/** What the car would refuse. */
export interface Problem {
  code: string;
  n?: number;
  layer?: number;
  key?: string;
  why?: string;
}

export const SIZES: Record<string, [number, number]>;
export const TYPES: Record<string, LayerType | undefined>;
export const TOKENS: Record<Look, Record<string, number>>;
export const BUILTINS: Set<string>;
export const CAR_AUTO: Record<string, string>;
export const ROAD_AUTO: Record<string, string>;
export const UNIT_WORDS: string[];
export const MAX_LAYERS: number;
export const MAX_EXPR: number;
export const MAX_NAME: number;
export const MAX_ABOUT: number;
export const MAX_BYTES: number;
export const MAX_TEXT: number;
export const MAX_OBJECTS: number;
export const MQTT_CHANNEL: RegExp;
export const PARTS: { names: string[]; of(layer: Layer): Set<string> };
export const color: { css(argb: number): string; hex(argb: number): string };

export function parse(expression: string): Node;
export function template(text: string): (string | { node: Node })[];
/** Adds every name the expression reads. */
export function collect(node: Node, into: Set<string>): void;
export function evaluate(
  node: Node,
  lookup: (name: string) => unknown,
): unknown;
export function num(value: unknown): number | null;
export function truthy(value: unknown): boolean;
export function tyreText(bar: number, unit: string, mark: string): string;
/** A number's text with the page's decimal mark. */
export function shown(text: string, mark: string): string;
export function mqttValue(raw: unknown): string | number | null;
export function hasLink(text: unknown): boolean;
export function cleanDoc(doc: WidgetDoc): WidgetDoc;
export function docProblems(doc: WidgetDoc): Problem[];
/** The file's size as the car measures it. */
export function carBytes(doc: WidgetDoc): number;
/** Draws a widget with sample readings; null when the canvas isn't laid out yet. */
export function renderStill(
  canvas: HTMLCanvasElement,
  doc: WidgetDoc,
  opts: Shown & { theme: Look; units: Units; pad?: number },
): Widget | null;
export function now(): number;
