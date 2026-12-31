// Shared: Muse: lets the owner's AI agent check and control this car.
import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { MuseStatus } from '@api/endpoints/muse';
import { readAgain } from '@api/queries';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import AutoGrid from '@components/cards/AutoGrid';
import LinkCard from '@components/cards/LinkCard';
import LoadFailed from '@components/feedback/LoadFailed';
import Hero from '@components/layout/Hero';
import TabbedPage from '@components/layout/TabbedPage';
import AccessCard from './AccessCard';
import ActivityCard from './ActivityCard';
import CarLinkCard from './CarLinkCard';
import {
  ago,
  guideUrl,
  mostTokens,
  say,
  tokensOf,
} from '@features/muse/museText';
import TokensCard from './TokensCard';
import ToolsCard from './ToolsCard';
import { useMuseStatus } from '@features/muse/useMuse';
import { FileTextIcon, SparklesIcon } from '@components/icons/lucide';

function Numbers({ status }: { status: MuseStatus }) {
  const t = usePageColors();
  const tokens = tokensOf(status);
  const last = Math.max(0, ...tokens.map(x => x.lastUsedSec ?? 0));
  const numbers = {
    tokens: say('stat_tokens_value', {
      n: tokens.length,
      max: mostTokens(status),
    }),
    control: say(status.allowControl ? 'stat_control_on' : 'stat_control_off'),
    last: ago(last) || say('stat_last_never'),
  };
  return (
    <View style={styles.numbers}>
      {Object.entries(numbers).map(([key, value]) => (
        <View key={key} style={styles.number}>
          <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
            {say(`stat_${key}`)}
          </Text>
          <Text
            style={[
              styles.value,
              { color: t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function MuseScreen() {
  const { data: status, failed } = useMuseStatus();
  const [scrollTo, setScrollTo] = useState<{ y: number; key: number }>();
  const at = useRef({ card: 0, list: 0 });
  const on = !!status?.enabled;
  const title = status
    ? on
      ? 'hero_on'
      : 'hero_off'
    : failed
    ? 'hero_error'
    : 'hero_checking';
  return (
    <TabbedPage
      scrollTo={scrollTo}
      hero={
        <Hero
          icon={SparklesIcon}
          title={say(title)}
          desc={say('subtitle')}
          on={on}
          badge={{
            state: on ? 'active' : 'inactive',
            text: status ? tr(on ? 'status.on' : 'status.off') : '—',
          }}
        >
          {status && <Numbers status={status} />}
        </Hero>
      }
    >
      {failed && !status && (
        <LoadFailed
          text={say('load_failed')}
          onRetry={() => readAgain(['muse'])}
        />
      )}
      <AutoGrid min={480} gap={16}>
        <AccessCard
          status={status}
          toTokens={() =>
            setScrollTo({
              y: at.current.card + at.current.list,
              key: (scrollTo?.key ?? 0) + 1,
            })
          }
        />
        <CarLinkCard status={status} failed={failed} />
      </AutoGrid>
      <View onLayout={e => (at.current.card = e.nativeEvent.layout.y)}>
        <TokensCard
          status={status}
          failed={failed}
          onListAt={y => (at.current.list = y)}
        />
      </View>
      <ToolsCard status={status} />
      <ActivityCard />
      <LinkCard
        icon={FileTextIcon}
        title={say('guide_title')}
        desc={say('guide_desc')}
        onPress={() => openUrl(guideUrl(status))}
      />
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, marginTop: 16 },
  number: { flexGrow: 1, gap: 2 },
  value: { fontWeight: '600' },
});
