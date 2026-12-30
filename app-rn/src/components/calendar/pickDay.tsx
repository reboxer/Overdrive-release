// Shared: the calendar that picks one day.
import React from 'react';
import { tr } from '@i18n/useT';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import MonthGrid, {
  dayStart,
  type DayLimits,
  type DayMarks,
} from './MonthGrid';

export { dayStart, type DayMarks };

interface Options {
  /** The days between them are tinted. */
  from?: number;
  to?: number;
  marks?: DayMarks;
  days?: DayLimits;
}

function Calendar({ value, ...options }: Options & { value: number }) {
  const { close } = useDialogControl();
  return (
    <MonthGrid
      {...options}
      start={value}
      selected={[value]}
      onPick={ms => close(String(ms))}
    />
  );
}

/** The picked day's start, or null when the calendar was closed. All values are day starts. */
export async function pickDay(
  value: number,
  options?: Options,
): Promise<number | null> {
  const id = await showDialog({
    content: <Calendar {...options} value={value} />,
    actions: [{ id: 'close', label: tr('common.close') }],
  });
  return id === null || id === 'close' ? null : Number(id);
}
