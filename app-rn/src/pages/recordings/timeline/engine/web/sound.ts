// The video's sound: the volume chosen, and quiet where the browser insists or it plays too fast to follow.
export class Sound {
  private muted = false;
  private volume = 1;
  /** The browser wouldn't start with sound before anything was touched. */
  private silenced = false;

  constructor(private video: HTMLVideoElement, private fast: () => boolean) {
    for (const e of ['pointerup', 'keydown'])
      document.addEventListener(e, this.touched);
  }

  close() {
    for (const e of ['pointerup', 'keydown'])
      document.removeEventListener(e, this.touched);
  }

  set(muted: boolean, volume: number) {
    this.muted = muted;
    this.volume = volume;
    this.apply();
  }

  apply() {
    this.video.volume = this.volume;
    this.video.muted = this.muted || this.silenced || this.fast();
  }

  /** The browser wouldn't play. True: without sound it may. */
  refused(): boolean {
    if (this.video.muted) return false;
    this.silenced = true;
    this.apply();
    return true;
  }

  private touched = () => {
    if (!this.silenced) return;
    this.silenced = false;
    this.apply();
  };
}
