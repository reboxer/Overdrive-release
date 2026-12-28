// Browser: a date field, the browser's own input type="date"; dates are yyyy-MM-dd.
import React, { useState } from 'react';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import type { DateFieldProps } from './dateFieldTypes';

export default function DateField({
  value,
  min,
  label,
  disabled,
  onChange,
}: DateFieldProps) {
  const t = useWebTokens();
  const compact = useCompact();
  const [focused, setFocused] = useState(false);
  return React.createElement('input', {
    type: 'date',
    required: true,
    value,
    min,
    disabled,
    'aria-label': label,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    style: {
      boxSizing: 'border-box',
      minHeight: sizes.button.height,
      width: compact ? '100%' : 280,
      maxWidth: '100%',
      minWidth: 0,
      padding: '0 14px',
      fontSize: sizes.fs.body,
      fontFamily: 'inherit',
      color: t.onSurface,
      backgroundColor: t.cssWell,
      border: `1px solid ${focused ? t.primary : t.outlineVariant}`,
      borderRadius: 8,
      opacity: disabled ? 0.5 : 1,
    },
  });
}
