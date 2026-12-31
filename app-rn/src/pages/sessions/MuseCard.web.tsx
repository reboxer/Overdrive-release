// Browser: whether Muse can connect, and the way to its page.
import React from 'react';
import { useNavigation } from '@react-navigation/native';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import SettingRow from '@components/rows/SettingRow';
import { say, summary } from '@features/muse/museText';
import { useMuseStatus } from '@features/muse/useMuse';
import { SparklesIcon } from '@components/icons/lucide';

export default function MuseCard() {
  const navigation = useNavigation();
  const { data, failed } = useMuseStatus();
  return (
    <WCard icon={SparklesIcon} title={say('page_title')}>
      <SettingRow
        last
        name={data ? summary(data) : failed ? say('summary_failed') : '—'}
        desc={say('subtitle')}
        control={
          <WButton
            secondary
            label={say('set_up')}
            onPress={() => navigation.navigate('muse' as never)}
          />
        }
      />
    </WCard>
  );
}
