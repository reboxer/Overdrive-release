// Browser: its own range input without its track.
import React, { useState } from 'react';
import type { SliderInputProps } from './sliderTypes';

const THUMB =
  'width:var(--thumb);height:var(--thumb);border:0;border-radius:50%;background:var(--color)';
const FOCUS =
  'box-shadow:0 0 0 3px color-mix(in srgb,var(--color) 40%,transparent)';
const CSS = `
.range{position:absolute;inset:0;width:100%;height:100%;margin:0;appearance:none;background:none;outline:0;direction:ltr;cursor:pointer;touch-action:pan-y}
.range:disabled{cursor:default}
.range::-webkit-slider-runnable-track{background:none}
.range::-moz-range-track{background:none}
.range::-webkit-slider-thumb{appearance:none;${THUMB}}
.range::-moz-range-thumb{${THUMB}}
.range:focus-visible::-webkit-slider-thumb{${FOCUS}}
.range:focus-visible::-moz-range-thumb{${FOCUS}}
`;
const MOVES = /^(Arrow|Page|Home|End)/;

export default function SliderInput({
  value,
  min,
  max,
  step = 1,
  onChange,
  onRelease,
  onStart,
  disabled,
  label,
  thumb,
  color,
}: SliderInputProps) {
  // Like Android's: under the finger it follows that, not a value its page rounds.
  const [held, setHeld] = useState<number>();
  const release = (input: HTMLInputElement) =>
    // The last move can still be on its way.
    setTimeout(() => {
      setHeld(undefined);
      onRelease?.(Number(input.value));
    });
  return (
    <>
      <style href="range" precedence="default">
        {CSS}
      </style>
      <input
        type="range"
        className="range"
        value={held ?? value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-label={label}
        style={{ '--thumb': `${thumb}px`, '--color': color } as object}
        onChange={e => {
          const next = Number(e.target.value);
          setHeld(next);
          onChange?.(next);
        }}
        onPointerDown={e => {
          const input = e.currentTarget;
          onStart?.();
          // It can be let go anywhere.
          const up = () => {
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            release(input);
          };
          window.addEventListener('pointerup', up);
          window.addEventListener('pointercancel', up);
        }}
        onKeyUp={e => {
          if (MOVES.test(e.key)) release(e.currentTarget);
        }}
      />
    </>
  );
}
