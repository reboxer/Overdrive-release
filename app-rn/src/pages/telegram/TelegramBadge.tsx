// Shared: whether the bot is set up and paired (#tgStatusBadge).
import React from 'react';
import { tr } from '@i18n/useT';
import StatusBadge from '@components/feedback/StatusBadge';
import { useTelegramStatus } from './telegramStore';

export default function TelegramBadge() {
  const status = useTelegramStatus().data;
  return (
    <StatusBadge
      state={status?.paired ? 'active' : 'inactive'}
      text={tr(
        `telegram.badge_${
          status?.paired ? 'paired' : status?.configured ? 'pending' : 'not_set'
        }`,
      )}
    />
  );
}
