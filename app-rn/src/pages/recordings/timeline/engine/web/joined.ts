// Draws the dashcam view: the windshield clip on top, and under it the left, rear and right cameras of the 360° clip.
import {
  bend,
  eachFrame,
  RECTIFY,
  VideoShader,
} from '@components/media/videoGl';
import { clamp } from '@lib/values';
import type { Grid } from './details';

const FRAG = `${RECTIFY}
uniform sampler2D uGrid, uFront;
uniform float uStrip, uSplit, uCrop;
uniform vec2 uHalfTexel, uCell0, uCell1, uCell2;
varying vec2 vUV;
void main() {
  vec2 p = vec2(vUV.x, 1.0 - vUV.y);
  if (p.y < uStrip) { gl_FragColor = texture2D(uGrid, p); return; }
  if (p.y < uSplit) {
    gl_FragColor = texture2D(uFront, vec2(p.x, uCrop + (p.y / uSplit) * (1.0 - 2.0 * uCrop)));
    return;
  }
  float x = p.x * 3.0;
  float cell = clamp(floor(x), 0.0, 2.0);
  vec2 o = cell < 0.5 ? uCell0 : (cell < 1.5 ? uCell1 : uCell2);
  vec2 at = vec2(x - cell, (p.y - uSplit) / (1.0 - uSplit));
  vec2 src = clamp(o + rectify(at) * 0.5, o + uHalfTexel, o + 0.5 - uHalfTexel);
  if (uStrip > 0.0 && o.y < 0.25) src.y = max(src.y, uStrip + uHalfTexel.y);
  gl_FragColor = texture2D(uGrid, src);
}`;

export class Joined {
  /** Frames of the windshield clip taken so far. */
  taken = 0;
  private shader: VideoShader;
  private grid: Grid | null = null;
  private stops: (() => void)[] = [];
  private fresh = [false, false];
  private has = [false, false];
  private next = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private around: HTMLVideoElement,
    private front: HTMLVideoElement,
    private on: {
      onDrawn: () => void;
      onFail: () => void;
      /** Each frame of either clip, seconds. */
      onAround: (time: number) => void;
      onFront: (time: number) => void;
    },
  ) {
    this.shader = new VideoShader(canvas, FRAG, ['uGrid', 'uFront']);
    canvas.addEventListener('webglcontextlost', this.fail);
  }

  arrange(grid: Grid, strength: number) {
    const { shader } = this;
    this.grid = grid;
    const { k1, k2 } = bend(grid.raw ? strength : 0);
    shader.set('uK1', k1);
    shader.set('uK2', k2);
    shader.set('uAspect', grid.aspect);
    shader.set('uStrip', grid.strip);
    shader.set('uSplit', grid.split);
    grid.cells.forEach(([x, y], i) => shader.set(`uCell${i}`, x, y));
    this.canvas.width = grid.width;
    this.canvas.height = grid.height;
    this.soon();
  }

  get running() {
    return this.stops.length > 0;
  }

  start() {
    if (this.running) return;
    this.has = [false, false];
    this.stops = [
      eachFrame(this.around, t => this.frame(0, t, this.on.onAround)),
      eachFrame(this.front, t => this.frame(1, t, this.on.onFront)),
    ];
  }

  stop() {
    this.stops.forEach(f => f());
    this.stops = [];
    cancelAnimationFrame(this.next);
    this.next = 0;
  }

  private frame(i: number, time: number, tell: (time: number) => void) {
    this.fresh[i] = true;
    this.soon();
    tell(time);
  }

  private soon() {
    if (this.running) this.next ||= requestAnimationFrame(this.draw);
  }

  private draw = () => {
    this.next = 0;
    const { shader, grid } = this;
    if (!grid) return;
    for (const [i, video] of [this.around, this.front].entries()) {
      if (!this.fresh[i] || video.readyState < 2 || !video.videoWidth) continue;
      if (!shader.take(i, video)) return this.fail();
      this.fresh[i] = false;
      this.has[i] = true;
      if (i) this.taken++;
    }
    if (!this.has[0] || !this.has[1]) return;
    const { around, front } = this;
    shader.set('uHalfTexel', 0.5 / around.videoWidth, 0.5 / around.videoHeight);
    // The windshield picture fills its part: what is too high is cut off at both ends.
    const part = grid.width / grid.height / grid.split;
    const own = front.videoWidth / front.videoHeight;
    shader.set('uCrop', clamp((1 - own / part) / 2, 0, 0.45));
    shader.draw();
    this.on.onDrawn();
  };

  private fail = () => {
    this.stop();
    this.on.onFail();
  };

  close() {
    this.stop();
    this.canvas.removeEventListener('webglcontextlost', this.fail);
    this.shader.close();
  }
}
