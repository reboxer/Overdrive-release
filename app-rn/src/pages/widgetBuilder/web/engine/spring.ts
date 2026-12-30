// Browser: how a number glides to a new reading, in the same steps as the car's (Spring.kt).
import { table } from './types';

interface Feel {
  /** Higher is quicker. */
  speed: number;
  /** Below 1 it overshoots a little. */
  damping: number;
}
export const FEELS = table<Feel>({
  number: { speed: 15, damping: 1 },
  liquid: { speed: 11, damping: 0.7 },
});

const PARTS = 4;

export class Spring {
  velocity = 0;
  target: number;

  constructor(public value: number, private readonly feel: Feel) {
    this.target = value;
  }

  get moving() {
    return this.value !== this.target || this.velocity !== 0;
  }

  set(target: number, instant: boolean) {
    this.target = target;
    if (instant) this.rest();
  }

  private rest() {
    this.value = this.target;
    this.velocity = 0;
  }

  /** `dt` seconds later; true while it still moves. */
  step(dt: number): boolean {
    if (!this.moving) return false;
    const { speed, damping } = this.feel;
    const h = dt / PARTS;
    for (let i = 0; i < PARTS; i++) {
      const pull = speed * speed * (this.target - this.value);
      this.velocity += (pull - 2 * damping * speed * this.velocity) * h;
      this.value += this.velocity * h;
    }
    const size = Math.max(1, Math.abs(this.target));
    if (
      Math.abs(this.value - this.target) < 1e-4 * size &&
      Math.abs(this.velocity) < 1e-3 * size
    )
      this.rest();
    return this.moving;
  }
}
