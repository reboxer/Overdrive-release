// Shared: the date field's props (DateField.android / DateField.web).
export interface DateFieldProps {
  /** yyyy-MM-dd. */
  value: string;
  /** The first date allowed, yyyy-MM-dd. */
  min?: string;
  label: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}
