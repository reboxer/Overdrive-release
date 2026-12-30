// Browser: draws the strip on a canvas.
import { MARK_ICONS } from './icons';
import { FONTS, STRIPES, type Colours, type Font, type Painter } from './paint';

const FAMILY =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const fontOf = (font: Font) =>
  `${FONTS[font][1]} ${FONTS[font][0]}px ${FAMILY}`;

const icons = MARK_ICONS.map(i => ({
  fill: i.fill ? new Path2D(i.fill) : null,
  lines: i.lines ? new Path2D(i.lines) : null,
  width: i.width ?? 1,
}));

/** One tile of upright stripes; the pattern turns it. */
function stripesOf(
  g: CanvasRenderingContext2D,
  { period, width }: { period: number; width: number },
  base: string,
  stripe: string,
): CanvasPattern {
  // Drawn four times as large, so the edges stay sharp when it is turned.
  const tile = document.createElement('canvas');
  tile.width = period * 4;
  tile.height = period * 4;
  const t = tile.getContext('2d')!;
  t.fillStyle = base;
  t.fillRect(0, 0, tile.width, tile.height);
  t.fillStyle = stripe;
  t.fillRect(0, 0, width * 4, tile.height);
  return g.createPattern(tile, 'repeat')!;
}

export function createPainter(
  canvas: HTMLCanvasElement,
  c: Colours,
): Painter & { width: number; height: number } {
  const g = canvas.getContext('2d')!;
  const widths = new Map<string, number>();
  const patterns = {
    gap: stripesOf(g, STRIPES.gap, c.gap, c.gapStripe),
    live: stripesOf(g, STRIPES.live, c.live, c.liveStripe),
  };
  let kept: HTMLCanvasElement | null = null;
  const round = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  };
  const painter = {
    width: 0,
    height: 0,
    begin(k: number) {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(painter.width * dpr));
      const h = Math.max(1, Math.round(painter.height * dpr));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      g.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, painter.width / k, painter.height / k);
    },
    end() {},
    keep() {
      kept ??= document.createElement('canvas');
      kept.width = canvas.width;
      kept.height = canvas.height;
      kept.getContext('2d')!.drawImage(canvas, 0, 0);
    },
    old(a: number) {
      if (!kept) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = a;
      g.drawImage(kept, 0, 0);
      g.globalAlpha = 1;
    },
    widthOf(text: string, font: Font) {
      const key = font + text;
      let w = widths.get(key);
      if (w === undefined) {
        g.font = fontOf(font);
        w = g.measureText(text).width;
        if (widths.size > 1000) widths.clear();
        widths.set(key, w);
      }
      return w;
    },
    bar(x: number, y: number, w: number, h: number, colour: string) {
      g.fillStyle = colour;
      g.fillRect(x, y, w, h);
    },
    block(
      x: number,
      y: number,
      w: number,
      h: number,
      r: number,
      colour: string,
    ) {
      round(x, y, w, h, r);
      g.fillStyle = colour;
      g.fill();
    },
    outline(
      x: number,
      y: number,
      w: number,
      h: number,
      r: number,
      colour: string,
      width: number,
      dashed: boolean,
    ) {
      round(x, y, w, h, r);
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.setLineDash(dashed ? [4, 3] : []);
      g.stroke();
    },
    stripes(
      x: number,
      y: number,
      w: number,
      h: number,
      r: number,
      kind: 'gap' | 'live',
      shift: number,
    ) {
      patterns[kind].setTransform(
        new DOMMatrix().translate(shift, 0).rotate(45).scale(0.25),
      );
      round(x, y, w, h, r);
      g.fillStyle = patterns[kind];
      g.fill();
    },
    text(
      text: string,
      x: number,
      y: number,
      font: Font,
      colour: string,
      centred: boolean,
    ) {
      g.font = fontOf(font);
      g.textAlign = centred ? 'center' : 'left';
      g.fillStyle = colour;
      g.fillText(text, x, y);
    },
    icon(kind: number, x: number, y: number, size: number, colour: string) {
      const icon = icons[kind];
      g.save();
      g.translate(x - size / 2, y - size / 2);
      g.scale(size / 24, size / 24);
      if (icon.fill) {
        g.fillStyle = colour;
        g.fill(icon.fill);
      }
      if (icon.lines) {
        g.setLineDash([]);
        g.strokeStyle = colour;
        g.lineWidth = icon.width;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.stroke(icon.lines);
      }
      g.restore();
    },
    alpha(a: number) {
      g.globalAlpha = a;
    },
    edges(width: number, height: number, edge: number) {
      const clear = c.panel + '00';
      for (const [from, to, x] of [
        [0, edge, 0],
        [width, width - edge, width - edge],
      ]) {
        const fade = g.createLinearGradient(from, 0, to, 0);
        fade.addColorStop(0, c.panel);
        fade.addColorStop(1, clear);
        g.fillStyle = fade;
        g.fillRect(x, 0, edge, height);
      }
    },
  };
  return painter;
}
