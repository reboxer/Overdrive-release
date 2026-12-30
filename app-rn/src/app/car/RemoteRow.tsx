// Car: the rail's Remote access row, there while a tunnel runs: its address, and over it a card to copy it or to open
// the QR and access code on the Dashboard.
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { dashboardApi } from '@api/endpoints/dashboard';
import { copyText } from '@platform/clipboard';
import { showToast } from '@platform/toast';
import { useRead } from '@hooks/useRead';
import { remote, tunnelName, tunnelPlaceholder } from '@lib/dashboardModel';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import DropMenu from '@components/buttons/DropMenu';
import Icon from '@components/icons/Icon';
import PrivateCover from '@components/privacy/PrivateCover';
import { railDims as dims } from './railDims';

const TUNNELS_MS = 5000;

export default function RemoteRow({
  words,
  onDetails,
}: {
  words: AnimatedStyle<ViewStyle>;
  onDetails: () => void;
}) {
  const t = useTheme();
  const { data } = useRead(['dashboard', 'daemons'], dashboardApi.daemons, {
    every: TUNNELS_MS,
  });
  const { kind, available } = remote(data);
  if (kind === 'off') return null;
  const tunnel = available[0];
  const text = tunnel
    ? tunnel.url.replace(/^https?:\/\//, '')
    : kind === 'failed'
    ? tr('dashboard.tunnel_failed')
    : tunnelPlaceholder(data);
  const dot =
    kind === 'online'
      ? t.statusSuccess
      : kind === 'failed'
      ? t.outline
      : t.statusWarning;
  const title = tr('dashboard.metric_tunnel');
  return (
    <DropMenu
      width={300}
      style={styles.card}
      trigger={open => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${text}`}
          android_ripple={t.ripple}
          onPress={open}
          style={styles.row}
        >
          <View style={styles.mark}>
            <View style={[styles.halo, { backgroundColor: dot }]} />
            <View style={[styles.dot, { backgroundColor: dot }]} />
          </View>
          <Animated.View style={[styles.words, words]}>
            <Text
              numberOfLines={1}
              style={[styles.title, { color: t.onSurface }]}
            >
              {title}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.url, { color: t.onSurfaceVariant }]}
            >
              {text}
            </Text>
          </Animated.View>
        </Pressable>
      )}
    >
      {close => (
        <>
          <Text
            numberOfLines={1}
            style={[styles.overline, { color: t.onSurfaceVariant }]}
          >
            {tunnel ? `${title} · ${tunnelName(tunnel.type)}` : title}
          </Text>
          <View
            style={[styles.address, { backgroundColor: t.page.wellStrong }]}
          >
            <Text selectable style={[styles.full, { color: t.primary }]}>
              {tunnel?.url ?? text}
            </Text>
            {tunnel && <PrivateCover />}
          </View>
          <View style={styles.actions}>
            {tunnel && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr('dashboard.cd_copy_url')}
                android_ripple={t.ripple}
                onPress={() => {
                  close();
                  copyText(tunnel.url);
                  showToast(tr('common.toast_url_copied_short'));
                }}
                style={[styles.copy, { backgroundColor: t.secondaryContainer }]}
              >
                <Icon name="copy" size={24} color={t.onSecondaryContainer} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              android_ripple={t.ripple}
              onPress={() => {
                close();
                onDetails();
              }}
              style={styles.details}
            >
              <Text style={[styles.detailsText, { color: t.primary }]}>
                {tr('rail.remote_details')}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </DropMenu>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: dims.footerRowHeight,
    marginTop: 4,
    paddingHorizontal: dims.contentInset,
  },
  mark: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    opacity: 0.22,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  words: { width: 116, marginStart: dims.labelGap },
  title: { fontSize: 13, ...medium },
  url: { fontSize: 12, fontFamily: 'monospace' },
  card: { padding: 16 },
  overline: { fontSize: 12, letterSpacing: 0.4, ...medium },
  address: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    overflow: 'hidden',
  },
  full: { fontSize: 13, fontFamily: 'monospace' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  details: {
    height: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 24,
    overflow: 'hidden',
  },
  detailsText: { fontSize: 14, ...medium },
  copy: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
