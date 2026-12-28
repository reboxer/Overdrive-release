// Shared: a dialog around a small form. It stays open until submit says the values were taken.
import React, { useState } from 'react';
import { tr } from '@i18n/useT';
import { showDialog, type DialogAction } from './dialog';

type Patch<T> = (change: Partial<T>) => void;

function Form<T extends object>({
  initial,
  onValues,
  render,
}: {
  initial: T;
  onValues: (values: T) => void;
  render: (values: T, change: Patch<T>) => React.ReactNode;
}) {
  const [values, setValues] = useState(initial);
  const change: Patch<T> = c =>
    setValues(v => {
      const next = { ...v, ...c };
      onValues(next);
      return next;
    });
  return <>{render(values, change)}</>;
}

/** True when it was submitted. */
export async function formDialog<T extends object>(opts: {
  title: string;
  initial: T;
  confirmLabel: string;
  render: (values: T, change: Patch<T>) => React.ReactNode;
  /** false keeps the dialog open. */
  submit: (values: T) => boolean | void | Promise<boolean | void>;
  /** Another button, at the start of the row. */
  extra?: DialogAction;
}): Promise<boolean> {
  let latest = opts.initial;
  const id = await showDialog({
    title: opts.title,
    wide: true,
    content: (
      <Form
        initial={opts.initial}
        onValues={v => (latest = v)}
        render={opts.render}
      />
    ),
    actions: [
      ...(opts.extra ? [{ ...opts.extra, start: true }] : []),
      { id: 'cancel', label: tr('common.cancel') },
      {
        id: 'ok',
        label: opts.confirmLabel,
        primary: true,
        onPress: () => opts.submit(latest),
      },
    ],
  });
  return id === 'ok';
}
