// Shared: the calendar that picks one day.
import React from 'react';
import { tr } from '@i18n/useT';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import MonthGrid, { dayStart, type DayMarks } from './MonthGrid';

export { dayStart, type DayMarks };

function Calendar({
  value,
  from,
  to,
  marks,
  first,
}: {
  value: number;
  from: number;
  to: number;
  marks?: DayMarks;
  first?: number;
}) {
  const { close } = useDialogControl();
  return (
    <MonthGrid
      start={value}
      selected={[value]}
      from={from}
      to={to}
      marks={marks}
      first={first}
      onPick={ms => close(String(ms))}
    />
  );
}

/** The picked day's start, or null when the calendar was closed. All values are day starts; with `first`, that day
 * and later ones can be picked instead of past ones. */
export async function pickDay(
  value: number,
  from: number,
  to: number,
  marks?: DayMarks,
  first?: number,
): Promise<number | null> {
  const id = await showDialog({
    content: (
      <Calendar value={value} from={from} to={to} marks={marks} first={first} />
    ),
    actions: [{ id: 'close', label: tr('common.close') }],
  });
  return id === null || id === 'close' ? null : Number(id);
}
