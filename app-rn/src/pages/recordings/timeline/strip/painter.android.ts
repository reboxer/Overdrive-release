'worklet';
// Car: draws the strip with Skia, on the thread that shows it.
import {
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkPaint,
  type SkParagraph,
  type SkPicture,
} from 'react-native-skia';
import { MARK_ICONS } from './icons';
import { FONTS, STRIPES, type Colours, type Font, type Painter } from './paint';

/** Slanted stripes with soft edges: how far they moved, their distance and width, what is between and on them. */
const STRIPED = `
uniform float shift, period, width;
uniform float4 base, stripe;
half4 main(float2 p) {
  float d = mod((p.x - shift + p.y) * 0.70710678, period);
  float on = clamp(d + 0.5, 0.0, 1.0) * clamp(width - d + 0.5, 0.0, 1.0)
    + clamp(d - period + 0.5, 0.0, 1.0);
  half4 b = half4(base), s = half4(stripe);
  b.rgb *= b.a;
  s.rgb *= s.a;
  return mix(b, s + b * (1.0 - s.a), on);
}`;

export function createPainter(
  c: Colours,
  textScale: number,
  show: (picture: SkPicture) => void,
): Painter {
  const recorder = Skia.PictureRecorder();
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  const line = Skia.Paint();
  line.setAntiAlias(true);
  line.setStyle(PaintStyle.Stroke);
  line.setStrokeCap(StrokeCap.Round);
  line.setStrokeJoin(StrokeJoin.Round);
  const dashes = Skia.PathEffect.MakeDash([4, 3], 0);
  const striped = Skia.RuntimeEffect.Make(STRIPED)!;
  const veil = Skia.Paint();
  const icons = MARK_ICONS.map(i => {
    return {
      fill: i.fill ? Skia.Path.MakeFromSVGString(i.fill) : null,
      lines: i.lines ? Skia.Path.MakeFromSVGString(i.lines) : null,
      width: i.width ?? 1,
    };
  });
  const colours = new Map<string, Float32Array>();
  const texts = new Map<string, { p: SkParagraph; w: number; foot: number }>();
  let g: SkCanvas = null as unknown as SkCanvas;
  let scale = 1;
  let faint = 1;
  let last: SkPicture | null = null;
  let kept: SkPicture | null = null;

  const colourOf = (name: string) => {
    let found = colours.get(name);
    if (!found) {
      found = Skia.Color(name);
      colours.set(name, found);
    }
    return found;
  };
  const inked = (paint: SkPaint, name: string) => {
    const colour = colourOf(name);
    paint.setColor(colour);
    if (faint < 1) paint.setAlphaf(colour[3] * faint);
    return paint;
  };
  const rounded = (x: number, y: number, w: number, h: number, r: number) => {
    const most = Math.max(0, Math.min(r, w / 2, h / 2));
    return Skia.RRectXY(Skia.XYWHRect(x, y, w, h), most, most);
  };
  /** Laid out once: the system's fonts have every language's letters. */
  const laidOut = (text: string, font: Font, colour: string) => {
    const key = `${font} ${colour} ${text}`;
    let found = texts.get(key);
    if (!found) {
      const [size, weight] = FONTS[font];
      const p = Skia.ParagraphBuilder.Make({ maxLines: 1 })
        .pushStyle({
          color: colourOf(colour),
          fontSize: size * textScale,
          fontFamilies: ['Roboto', 'sans-serif'],
          fontStyle: { weight: Number(weight) },
          fontFeatures: [{ name: 'tnum', value: 1 }],
        })
        .addText(text)
        .build();
      p.layout(4000);
      const [row] = p.getLineMetrics();
      found = { p, w: row ? row.width : 0, foot: row ? row.baseline : 0 };
      if (texts.size > 300) texts.clear();
      texts.set(key, found);
    }
    return found;
  };

  return {
    begin(k) {
      g = recorder.beginRecording();
      scale = k;
      g.save();
      g.scale(k, k);
      faint = 1;
    },
    end() {
      g.restore();
      last = recorder.finishRecordingAsPicture();
      show(last);
    },
    keep() {
      kept = last;
    },
    old(a) {
      if (!kept) return;
      veil.setAlphaf(a);
      g.save();
      g.scale(1 / scale, 1 / scale);
      g.saveLayer(veil);
      g.drawPicture(kept);
      g.restore();
      g.restore();
    },
    widthOf(text, font) {
      return laidOut(text, font, c.hour).w;
    },
    bar(x, y, w, h, colour) {
      g.drawRect(Skia.XYWHRect(x, y, w, h), inked(fill, colour));
    },
    block(x, y, w, h, r, colour) {
      g.drawRRect(rounded(x, y, w, h, r), inked(fill, colour));
    },
    outline(x, y, w, h, r, colour, width, dashed) {
      line.setStrokeWidth(width);
      line.setPathEffect(dashed ? dashes : null);
      g.drawRRect(rounded(x, y, w, h, r), inked(line, colour));
      line.setPathEffect(null);
    },
    stripes(x, y, w, h, r, kind, shift) {
      const { period, width } = STRIPES[kind];
      const base = colourOf(kind === 'gap' ? c.gap : c.live);
      const on = colourOf(kind === 'gap' ? c.gapStripe : c.liveStripe);
      fill.setAlphaf(1);
      fill.setShader(
        striped.makeShader([shift, period, width, ...base, ...on]),
      );
      g.drawRRect(rounded(x, y, w, h, r), fill);
      fill.setShader(null);
    },
    text(text, x, y, font, colour, centred) {
      const { p, w, foot } = laidOut(text, font, colour);
      if (faint < 1) {
        veil.setAlphaf(faint);
        g.saveLayer(veil);
      }
      p.paint(g, centred ? x - w / 2 : x, y - foot);
      if (faint < 1) g.restore();
    },
    icon(kind, x, y, size, colour) {
      const icon = icons[kind];
      g.save();
      g.translate(x - size / 2, y - size / 2);
      g.scale(size / 24, size / 24);
      if (icon.fill) g.drawPath(icon.fill, inked(fill, colour));
      if (icon.lines) {
        line.setStrokeWidth(icon.width);
        g.drawPath(icon.lines, inked(line, colour));
      }
      g.restore();
    },
    alpha(a) {
      faint = a;
    },
    edges(width, height, edge) {
      const from = colourOf(c.panel);
      const clear = Float32Array.of(from[0], from[1], from[2], 0);
      fill.setAlphaf(1);
      for (const x of [0, width]) {
        const to = x ? width - edge : edge;
        fill.setShader(
          Skia.Shader.MakeLinearGradient(
            Skia.Point(x, 0),
            Skia.Point(to, 0),
            [from, clear],
            null,
            TileMode.Clamp,
          ),
        );
        g.drawRect(Skia.XYWHRect(Math.min(x, to), 0, edge, height), fill);
      }
      fill.setShader(null);
    },
  };
}
