// Shared: "Show advanced options" on a simplified page: the menu's own switch, where the hidden settings are missed.
import React from 'react';
import { tr } from '@i18n/useT';
import { setUiMode, useUiMode } from '@hooks/uiMode';
import { BigCard, BigRow } from './BigRows';
import { SlidersHorizontalIcon } from '@components/icons/lucide';

/** Nothing in the classic interface. */
export default function AdvancedTile({
  name = tr('ui_mode.show_advanced'),
  note,
}: {
  /** What it brings on this page. */
  name?: string;
  note?: string;
}) {
  const shown = useUiMode(s => s.newInterface);
  const advanced = useUiMode(s => s.advanced);
  if (!shown) return null;
  return (
    <BigCard>
      <BigRow
        first
        icon={SlidersHorizontalIcon}
        name={name}
        note={note}
        toggle={{
          value: advanced,
          onChange: on => setUiMode({ advanced: on }),
        }}
      />
    </BigCard>
  );
}
