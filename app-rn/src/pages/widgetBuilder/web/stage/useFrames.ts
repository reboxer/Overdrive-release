// Browser: draws the widget's next frame for as long as something in it moves, and rests otherwise.
import { useEffect, useReducer } from 'react';
import { useBuilder } from '../builderStore';
import { frames } from '../readings';

/** After a pause it goes on from where it was, not from where it would have been. */
const LONGEST_STEP = 0.05;

export function useFrames(): void {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let request = 0;
    let last = 0;
    let drawnAt = 0;
    let waiting = true;
    const next = (time: number) => {
      const { widget } = useBuilder.getState();
      const dt = last ? (time - last) / 1000 : 1 / 60;
      last = time;
      const moving = widget.step(Math.min(LONGEST_STEP, dt));
      if (waiting || (moving && time - drawnAt >= widget.minFrameMs)) {
        widget.runLoops(time);
        draw();
        drawnAt = time;
        waiting = false;
        frames.drawn++;
      }
      request = moving ? requestAnimationFrame(next) : 0;
    };
    const wake = () => {
      waiting = true;
      if (request) return;
      last = 0;
      request = requestAnimationFrame(next);
    };
    wake();
    const stop = useBuilder.subscribe(
      (s, was) => s.beat !== was.beat && wake(),
    );
    return () => {
      stop();
      cancelAnimationFrame(request);
    };
  }, []);
}
