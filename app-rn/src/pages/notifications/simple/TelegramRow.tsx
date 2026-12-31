// Shared: how far Telegram is set up, with the way to its page.
import React from 'react';
import { useNavigation } from '@react-navigation/native';
import { getTelegram } from '@api/endpoints/telegram';
import { BigRow } from '@components/rows/BigRows';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { BOT } from '../TelegramTab';
import { SendIcon } from '@components/icons/lucide';

/** `state` is null when the car didn't say. */
export function useBot() {
  const { data, failed } = useRead(BOT, getTelegram);
  return {
    waiting: !data && !failed,
    state: !data
      ? null
      : data.paired
      ? 'ok'
      : data.configured
      ? 'pending'
      : 'unset',
  };
}

export default function TelegramRow() {
  const navigation = useNavigation();
  const { state } = useBot();
  return (
    <BigRow
      first
      icon={SendIcon}
      name={tr('notif.tab_telegram')}
      value={state ? tr(`notif.simple_tg_${state}`) : ''}
      onPress={() => navigation.navigate('telegram' as never)}
    />
  );
}
