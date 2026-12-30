// What is seen: the clip straightened, the last picture kept while another stream opens, and where the cameras are.
import { Straightener, type LensSpec } from '@components/media/lensDewarp';
import { isWindshield } from './footage';
import type { Player } from './player';
import type { Layout } from './playerTypes';

export class Screen {
  private straightener: Straightener | null | 'none' = null;
  private lensSpec = 'null';
  private layout = '';

  constructor(private p: Player) {}

  close() {
    if (this.straightener instanceof Straightener) this.straightener.close();
  }

  straighten() {
    const { clip } = this.p;
    const { lens, video } = this.p.el;
    const spec: LensSpec | null =
      clip && !this.p.dashcam.shown ? this.p.details.lens(clip) : null;
    const text = JSON.stringify(spec);
    if (text === this.lensSpec) return;
    this.lensSpec = text;
    lens.style.display = 'none';
    if (this.straightener === 'none' || (!spec && !this.straightener)) return;
    try {
      this.straightener ??= new Straightener(video, lens, () => {
        this.straightener = 'none';
        lens.style.display = 'none';
      });
      this.straightener.show(spec);
      if (spec) lens.style.display = '';
    } catch {
      // It plays as it was recorded.
      this.straightener = 'none';
    }
  }

  keep() {
    const { video, lens, joined } = this.p.el;
    // It stays on screen by itself until the next stream draws.
    if (this.p.dashcam.shown) return;
    const lensOn = lens.style.display !== 'none' && lens.width > 1;
    this.p.freeze.hold(lensOn ? lens : video);
    joined.style.zIndex = '';
  }

  tellLayout() {
    const { clip } = this.p;
    const { videoWidth: w, videoHeight: h } = this.p.el.video;
    const layout: Layout | null =
      // One camera saved alone needs no names.
      clip && clip.layout !== 'camera' && w && h
        ? {
            cameras: this.p.dashcam.shown
              ? 'dashcam'
              : isWindshield(clip)
              ? 'single'
              : clip.layout?.toLowerCase() === 'dashcam'
              ? 'dashcam'
              : 'standard',
            ratio: w / h,
          }
        : null;
    const text = JSON.stringify(layout);
    if (text === this.layout) return;
    this.layout = text;
    this.p.on.onLayout(layout);
  }
}
