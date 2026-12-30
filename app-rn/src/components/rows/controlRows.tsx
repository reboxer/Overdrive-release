// Shared: settings rows with their control: a switch, a slider, a drop-down or a choice of buttons.
import React from 'react';
import BtnGroup, { type BtnGroupProps } from '@components/buttons/BtnGroup';
import SelectField, {
  type SelectFieldProps,
} from '@components/forms/SelectField';
import Slider, { type ValueSliderProps } from '@components/forms/Slider';
import Toggle, { type ToggleProps } from '@components/forms/Toggle';
import SettingRow, { type SettingRowProps } from './SettingRow';

type Row = Omit<SettingRowProps, 'control'>;

/** `label` is what a screen reader says, when it isn't the row's name. */
export function SwitchRow({
  value,
  onChange,
  disabled,
  label,
  ...row
}: Row & ToggleProps) {
  return (
    <SettingRow
      {...row}
      control={
        <Toggle
          label={label ?? row.name}
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
      }
    />
  );
}

export function SliderRow({
  value,
  min,
  max,
  step,
  label,
  ends,
  onChange,
  onRelease,
  disabled,
  valueAfter,
  ...row
}: Row & ValueSliderProps) {
  return (
    <SettingRow
      {...row}
      control={
        <Slider
          value={value}
          min={min}
          max={max}
          step={step}
          label={label}
          ends={ends}
          onChange={onChange}
          onRelease={onRelease}
          disabled={disabled}
          valueAfter={valueAfter}
        />
      }
    />
  );
}

export function SelectRow<V extends string | number>({
  options,
  value,
  onChange,
  disabled,
  label,
  width,
  ...row
}: Row & SelectFieldProps<V>) {
  return (
    <SettingRow
      {...row}
      control={
        <SelectField
          label={label ?? row.name}
          options={options}
          value={value}
          onChange={onChange}
          disabled={disabled}
          width={width}
        />
      }
    />
  );
}

export function ChoiceRow<V extends string | number>({
  options,
  value,
  onChange,
  disabled,
  plain,
  ...row
}: Row & BtnGroupProps<V>) {
  return (
    <SettingRow
      {...row}
      control={
        <BtnGroup
          options={options}
          value={value}
          onChange={onChange}
          disabled={disabled}
          plain={plain}
        />
      }
    />
  );
}
