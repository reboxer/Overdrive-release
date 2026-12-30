// Car: a page that lives on the service's answers waits for the first one. While nobody answers it says so, tries again
// by itself and shows the way to the background services (WebViewFragment's error card).
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { apiRaw } from '@api/client';
import { useService } from '@api/serviceState';
import { useNow } from '@hooks/useNow';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import Spinner from '@components/feedback/Spinner';

const DELAYS_S = [2, 4, 8, 16, 30];

function ServiceDown() {
  const t = useTheme();
  const navigation = useNavigation();
  const [tries, setTries] = useState(0);
  /** null: asking right now. */
  const [next, setNext] = useState<number | null>(null);
  const now = useNow(next !== null, 500);
  const ask = async () => {
    setNext(null);
    // An answer opens the page.
    await apiRaw('/status').catch(() => undefined);
    setTries(n => n + 1);
  };
  useEffect(() => {
    const wait = DELAYS_S[Math.min(tries, DELAYS_S.length - 1)] * 1000;
    setNext(Date.now() + wait);
    const timer = setTimeout(ask, wait);
    return () => clearTimeout(timer);
  }, [tries]);
  const tile = { backgroundColor: t.page.tile };
  return (
    <View style={styles.fill}>
      <View style={styles.grid} importantForAccessibility="no-hide-descendants">
        {[0, 1].map(row => (
          <View key={row} style={styles.gridRow}>
            <View style={[styles.gridTile, tile]} />
            <View style={[styles.gridTile, tile]} />
          </View>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.center}>
        <View style={[styles.card, { backgroundColor: t.page.tileRaised }]}>
          <Spinner instant size={44} />
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: t.onSurface }]}
          >
            {tr('offline.service_down')}
          </Text>
          <Text style={[styles.body, { color: t.onSurfaceVariant }]}>
            {tr('offline.service_start')}
          </Text>
          <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: t.statusWarning }]} />
            <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
              {next === null
                ? tr('offline.retrying')
                : tr('offline.retry_in', {
                    n: Math.max(1, Math.ceil((next - now) / 1000)),
                  })}
            </Text>
          </View>
          <View style={styles.buttons}>
            <WButton
              label={tr('offline.retry_now')}
              disabled={next === null}
              onPress={ask}
            />
            <WButton
              secondary
              label={tr('daemons.hero_title')}
              onPress={() => navigation.navigate('daemons' as never)}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export default function ServiceGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const [opened] = useState(Date.now);
  const closed = useService(s => s.down && s.answeredAt < opened);
  return closed ? <ServiceDown /> : children;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grid: {
    ...StyleSheet.absoluteFill,
    gap: 16,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    opacity: 0.5,
  },
  gridRow: { flex: 1, flexDirection: 'row', gap: 16 },
  gridTile: { flex: 1, borderRadius: 20 },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 468,
    alignItems: 'center',
    paddingTop: 28,
    paddingHorizontal: 28,
    paddingBottom: 24,
    borderRadius: 28,
    elevation: 12,
  },
  title: {
    marginTop: 16,
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
  },
  body: { marginTop: 8, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  small: { fontSize: 12 },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
});
