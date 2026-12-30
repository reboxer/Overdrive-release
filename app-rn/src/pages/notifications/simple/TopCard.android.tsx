// Car: where alerts go: to how many phones, and Telegram. Each phone turns its own on.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { getPushDevices } from '@api/endpoints/notification';
import { BigCard, MainRow } from '@components/rows/BigRows';
import { BellIcon } from '@components/icons/lucide';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { useBot } from './TelegramRow';

export default function TopCard() {
  const t = usePageColors();
  const bot = useBot();
  const phones = useRead(['push', 'devices'], getPushDevices);
  // Without an answer it doesn't claim there are none.
  const count = phones.data?.length;
  const telegram = bot.state === 'ok';
  const known =
    !bot.waiting && (!!phones.data || phones.failed || phones.data === null);
  const none = count === 0 && !!bot.state && !telegram;
  let state = '';
  if (known) {
    if (count)
      state = tr(`notif.simple_to_phones${telegram ? '_tg' : ''}`, { count });
    else if (count === 0 && telegram) state = tr('notif.simple_to_tg');
    else state = tr(`notif.simple_state_${none ? 'none' : 'unknown'}`);
  }
  return (
    <BigCard on={!!count || telegram}>
      <MainRow
        icon={BellIcon}
        name={tr('notif.simple_title')}
        on={!!count || telegram}
        state={state}
      />
      {none && (
        <Text
          style={[
            styles.note,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.body },
          ]}
        >
          {tr('notif.simple_none_note')}
        </Text>
      )}
    </BigCard>
  );
}

const styles = StyleSheet.create({
  // Under the name, past the icon.
  note: { paddingStart: 96, paddingEnd: 20, paddingBottom: 16 },
});
