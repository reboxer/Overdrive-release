export interface InfoRow {
  label: string;
  value: string;
  /** A short note under the value (car only). */
  hint?: string;
  /** What a screen reader says instead of the value (car only). */
  spoken?: string;
  /** A text button beside the value (car only). */
  action?: { label: string; spoken: string; onPress: () => void };
}
