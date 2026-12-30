// Keeps the last picture on screen while another stream opens.
const FADE = 180;
const LONGEST = 6000;
const WIDEST = 1280;

export class Freeze {
  on = false;
  /** Until the dashcam view has drawn, the 360° picture under it isn't shown. */
  forDashcam = false;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private canvas: HTMLCanvasElement) {
    canvas.style.transition = `opacity ${FADE}ms`;
  }

  /** Takes the picture that is on screen; none yet: black. */
  hold(picture: HTMLVideoElement | HTMLCanvasElement, black = false) {
    if (this.forDashcam) return;
    const { canvas } = this;
    const video = picture instanceof HTMLVideoElement;
    const [w, h] = video
      ? [picture.videoWidth, picture.videoHeight]
      : [picture.width, picture.height];
    const there = w > 1 && (!video || picture.readyState >= 2);
    if (!there && !black) return;
    canvas.width = there ? Math.min(w, WIDEST) : 16;
    canvas.height = there ? Math.round((canvas.width * h) / w) : 9;
    const draw = canvas.getContext('2d');
    if (there) draw?.drawImage(picture, 0, 0, canvas.width, canvas.height);
    else draw?.fillRect(0, 0, 16, 9);
    canvas.style.display = '';
    canvas.style.opacity = '1';
    this.on = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.drop(), LONGEST);
  }

  /** The stream's own picture is there. */
  release() {
    if (this.on && !this.forDashcam) this.drop();
  }

  drop() {
    this.on = false;
    this.forDashcam = false;
    this.canvas.style.opacity = '0';
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.canvas.style.display = 'none'), FADE);
  }

  close() {
    clearTimeout(this.timer);
  }
}
