// Shared: a drop-down of a form (.md-field with a select): the label inside, the help below.
import React from 'react';
import { FormGroup } from './FormField';
import SelectField, { type SelectFieldProps } from './SelectField';

export default function FormSelect<V extends string | number>({
  hint,
  children,
  ...select
}: Omit<SelectFieldProps<V>, 'stretch' | 'inside'> & {
  label: string;
  hint?: string;
  /** Between the box and the help. */
  children?: React.ReactNode;
}) {
  return (
    <FormGroup inside hint={hint}>
      <SelectField stretch inside {...select} />
      {children}
    </FormGroup>
  );
}
