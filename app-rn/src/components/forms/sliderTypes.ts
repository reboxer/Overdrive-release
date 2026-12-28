export interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Every step while dragging. */
  onChange?: (value: number) => void;
  /** Once at the end of a drag or tap. */
  onRelease?: (value: number) => void;
  /** Finger down, before the first onChange. */
  onStart?: () => void;
  disabled?: boolean;
  label?: string;
}

/** Fills its parent. The value runs between the middles of the thumb at its two ends. */
export interface SliderInputProps extends SliderProps {
  thumb: number;
  /** The thumb's; 'transparent' where the parent draws its own. */
  color: string;
}

/** Where a value is, for what is drawn behind the thumb. */
export const percent = (value: number, min: number, max: number) =>
  `${
    Math.min(1, Math.max(0, (value - min) / (max - min || 1))) * 100
  }%` as const;
