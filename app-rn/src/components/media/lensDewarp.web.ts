// Browser: straightens clips recorded without lens correction while they play, with the car's own strength setting.
import type { Sidecar } from '@api/endpoints/recordings';
import { bend, eachFrame, RECTIFY, VideoShader } from './videoGl';

// Picture space runs down from the top of the frame. The telemetry strip there is shown as recorded.
const FRAG = `${RECTIFY}
uniform sampler2D uTex;
uniform float uStrip;
uniform vec2 uHalfTexel;
varying vec2 vUV;
void main() {
  vec2 p = vec2(vUV.x, 1.0 - vUV.y);
  if (p.y < uStrip) { gl_FragColor = texture2D(uTex, p); return; }
  vec2 tile = step(vec2(0.5), p) * 0.5;
  vec2 src = clamp(tile + rectify((p - tile) * 2.0) * 0.5, tile + uHalfTexel, tile + 0.5 - uHalfTexel);
  src.y = max(src.y, uStrip + uHalfTexel.y);
  gl_FragColor = texture2D(uTex, src);
}`;

export interface LensSpec {
  k1: number;
  k2: number;
  aspect: number;
  strip: number;
}

/** Null for a clip that needs nothing: already straightened, another lens model, or the setting at zero. */
export function lensSpec(sidecar: Sidecar, strength: number): LensSpec | null {
  const { lens } = sidecar;
  if (lens?.raw !== true || lens.model !== 'divide') return null;
  const { k1, k2 } = bend(strength);
  const aspect = Number(lens.aspect);
  if (k1 === 0 || !(aspect >= 0.25 && aspect <= 1)) return null;
  const rows = Number(lens.strip);
  const height = Number(lens.frame?.height ?? 0);
  return {
    k1,
    k2,
    aspect,
    strip: rows > 0 && height > 0 && rows * 2 < height ? rows / height : 0,
  };
}

/**
 * Draws a video straightened onto the canvas over it. Throws when WebGL isn't there; onFail: it stopped later on.
 * Either way the video itself is still under it.
 */
export class Straightener {
  private shader: VideoShader;
  private stop: (() => void) | null = null;
  private failed = false;

  constructor(
    private video: HTMLVideoElement,
    private canvas: HTMLCanvasElement,
    private onFail: () => void,
  ) {
    this.shader = new VideoShader(canvas, FRAG, ['uTex']);
    canvas.addEventListener('webglcontextlost', this.fail);
  }

  /** Null: nothing is drawn. */
  show(spec: LensSpec | null) {
    if (this.failed) return;
    this.stop?.();
    this.stop = null;
    if (!spec) return;
    this.shader.set('uK1', spec.k1);
    this.shader.set('uK2', spec.k2);
    this.shader.set('uAspect', spec.aspect);
    this.shader.set('uStrip', spec.strip);
    this.stop = eachFrame(this.video, this.draw);
  }

  private draw = () => {
    const { video, canvas, shader } = this;
    if (video.readyState < 2 || !video.videoWidth) return;
    // Setting it, even to the same size, clears it.
    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
    shader.set('uHalfTexel', 0.5 / canvas.width, 0.5 / canvas.height);
    if (shader.take(0, video)) shader.draw();
    else this.fail();
  };

  private fail = () => {
    if (this.failed) return;
    this.show(null);
    this.failed = true;
    this.onFail();
  };

  close() {
    this.show(null);
    this.canvas.removeEventListener('webglcontextlost', this.fail);
    this.shader.close();
  }
}
