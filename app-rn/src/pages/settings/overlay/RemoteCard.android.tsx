// Car: the Remote communication card under Status overlay (include_remote_communication_settings.xml,
// RemoteCommunicationSettingsBinder): voice, audio channel, cabin listener, output level, messages, the overlay
// permission, the two tests and the emergency stop. The emergency stop greys out everything else.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import {
  overlayNative,
  type RemoteField,
  type RemoteState,
} from '@platform/overlayNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';
import Card from '@components/cards/Card';
import M3Slider from '@components/forms/M3Slider';
import SegmentedButtons from '@components/buttons/SegmentedButtons';
import { M3Switch } from '@components/forms/M3SwitchRow';

type Values = Required<Omit<RemoteState, 'overlayAllowed'>>;

const DEFAULTS: Values = {
  voice: true,
  listener: false,
  messages: true,
  emergency: false,
  outputOverride: false,
  outputLevel: 70,
  channel: 'media',
};

function SwitchLine({
  title,
  sub,
  value,
  disabled,
  dim,
  onPress,
}: {
  title: string;
  sub?: string;
  value: boolean;
  disabled?: boolean;
  dim?: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={[styles.line, dim && styles.dim]}
    >
      <View style={styles.flex}>
        <Text style={[m3.bodyLarge, { color: t.onSurface }]}>{title}</Text>
        {!!sub && (
          <Text
            style={[m3.bodySmall, styles.mt2, { color: t.onSurfaceVariant }]}
          >
            {sub}
          </Text>
        )}
      </View>
      <View style={[styles.end, disabled && styles.dimSwitch]}>
        <M3Switch value={value} />
      </View>
    </Pressable>
  );
}

/** Widget.Material3.Button.OutlinedButton with a start icon. */
function OutlinedButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  const color = disabled ? t.onSurfaceVariant : t.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={[
        styles.outlined,
        { borderColor: t.outline },
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={18} color={color} />
      <Text numberOfLines={1} style={[m3.labelLarge, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function RemoteCard() {
  const t = useTheme();
  const [loaded, setLoaded] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [v, setV] = useState<Values>(DEFAULTS);
  // The slider's live value; v.outputLevel is the saved one.
  const [level, setLevel] = useState(DEFAULTS.outputLevel);

  const refresh = () =>
    overlayNative
      .remote()
      .then(r => {
        setAllowed(r.overlayAllowed);
        if (r.voice === undefined) return;
        const next: Values = {
          voice: !!r.voice,
          listener: !!r.listener,
          messages: !!r.messages,
          emergency: !!r.emergency,
          outputOverride: !!r.outputOverride,
          outputLevel: r.outputLevel ?? DEFAULTS.outputLevel,
          channel: r.channel === 'navigation' ? 'navigation' : 'media',
        };
        setV(next);
        setLevel(next.outputLevel);
        setLoaded(true);
      })
      .catch(() => undefined);
  useRead(['overlay', 'remote'], refresh, { every: false });

  const save = (field: RemoteField, value: boolean | number | string) => {
    overlayNative
      .setRemote(field, value)
      .catch(() => false)
      .then(ok => {
        if (!ok) refresh();
      });
  };
  const flip = (field: 'voice' | 'listener' | 'messages' | 'emergency') => {
    const next = !v[field];
    setV(p => ({ ...p, [field]: next }));
    save(field, next);
  };

  const off = !loaded || v.emergency;
  const sliderOn = loaded && v.outputOverride && !v.emergency;
  return (
    <Card style={styles.card}>
      <View style={styles.pad}>
        <View style={styles.head}>
          <Icon
            name="overlay_mic_active"
            size={24}
            color={t.onSurfaceVariant}
          />
          <View style={styles.headText}>
            <Text style={[m3.titleMedium, { color: t.onSurface }]}>
              {tr('settings.remote_communication_title')}
            </Text>
            <Text
              style={[m3.bodySmall, styles.mt2, { color: t.onSurfaceVariant }]}
            >
              {tr('settings.remote_communication_subtitle')}
            </Text>
          </View>
        </View>

        <View style={styles.mt14}>
          <SwitchLine
            title={tr('settings.remote_voice_title')}
            value={v.voice}
            disabled={off}
            dim={v.emergency}
            onPress={() => flip('voice')}
          />
        </View>

        <View style={[styles.mt12, v.emergency && styles.dim]}>
          <Text style={[m3.bodyLarge, { color: t.onSurface }]}>
            {tr('settings.remote_audio_channel_title')}
          </Text>
          <Text
            style={[m3.bodySmall, styles.mt2, { color: t.onSurfaceVariant }]}
          >
            {tr('settings.remote_audio_channel_subtitle')}
          </Text>
          <View style={styles.mt8} pointerEvents={off ? 'none' : 'auto'}>
            <SegmentedButtons
              options={[
                {
                  key: 'media',
                  label: tr('settings.remote_audio_channel_media'),
                },
                {
                  key: 'navigation',
                  label: tr('settings.remote_audio_channel_navigation'),
                },
              ]}
              value={v.channel}
              onChange={c => {
                if (c === v.channel) return;
                setV(p => ({ ...p, channel: c }));
                save('channel', c);
              }}
            />
          </View>
        </View>

        <View style={styles.mt8}>
          <SwitchLine
            title={tr('settings.remote_listener_title')}
            sub={tr('settings.remote_listener_subtitle')}
            value={v.listener}
            disabled={off}
            dim={v.emergency}
            onPress={() => flip('listener')}
          />
        </View>

        <View style={styles.mt8}>
          <SwitchLine
            title={tr('settings.remote_output_override_title')}
            sub={tr('settings.remote_output_override_subtitle')}
            value={v.outputOverride}
            disabled={off}
            onPress={() => {
              const next = !v.outputOverride;
              setV(p => ({ ...p, outputOverride: next }));
              save('outputOverride', next);
            }}
          />
        </View>

        <View style={[styles.levelRow, !sliderOn && styles.dim]}>
          <Text style={[m3.bodyLarge, styles.flex, { color: t.onSurface }]}>
            {tr('settings.remote_output_level')}
          </Text>
          <Text style={[m3.labelLarge, { color: t.primary }]}>
            {v.outputOverride
              ? tr('settings.remote_output_value', { n: level })
              : tr('settings.remote_output_car_volume')}
          </Text>
        </View>
        <M3Slider
          value={level}
          min={0}
          max={100}
          step={5}
          label={tr('settings.remote_output_level')}
          disabled={!sliderOn}
          onChange={setLevel}
          onRelease={next => {
            if (next === v.outputLevel) return;
            overlayNative
              .setRemote('outputLevel', next)
              .catch(() => false)
              .then(ok => {
                if (ok) setV(p => ({ ...p, outputLevel: next }));
                else refresh();
              });
          }}
        />

        <View style={styles.mt2}>
          <SwitchLine
            title={tr('settings.remote_messages_title')}
            value={v.messages}
            disabled={off}
            dim={v.emergency}
            onPress={() => flip('messages')}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => overlayNative.openOverlayPermission()}
          android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
          style={styles.permission}
        >
          <Text
            style={[m3.bodyMedium, styles.flex, { color: t.onSurfaceVariant }]}
          >
            {tr('settings.remote_overlay_permission')}
          </Text>
          <Text
            style={[
              m3.labelLarge,
              {
                color:
                  allowed == null
                    ? t.onSurfaceVariant
                    : allowed
                    ? t.primary
                    : t.error,
              },
            ]}
          >
            {tr(
              allowed == null
                ? 'settings.remote_overlay_checking'
                : allowed
                ? 'settings.remote_overlay_allowed'
                : 'settings.remote_overlay_required',
            )}
          </Text>
        </Pressable>

        <View style={styles.tests}>
          <OutlinedButton
            icon="volume_on"
            label={tr('settings.remote_test_speaker')}
            disabled={off || !v.voice}
            onPress={() => overlayNative.testSpeaker()}
          />
          <OutlinedButton
            icon="notifications"
            label={tr('settings.remote_test_message')}
            disabled={off || !v.messages}
            onPress={() => overlayNative.testMessage()}
          />
        </View>

        <View style={styles.mt10}>
          <SwitchLine
            title={tr('settings.remote_emergency_title')}
            sub={tr('settings.remote_emergency_subtitle')}
            value={v.emergency}
            disabled={!loaded}
            onPress={() => flip('emergency')}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { marginTop: 16, marginBottom: 16 },
  pad: { padding: 16 },
  head: { flexDirection: 'row', alignItems: 'center' },
  headText: { flex: 1, marginStart: 16 },
  line: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  end: { marginStart: 16 },
  dim: { opacity: 0.5 },
  dimSwitch: { opacity: 0.6 },
  disabled: { opacity: 0.38 },
  levelRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  permission: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingVertical: 8,
  },
  tests: { flexDirection: 'row', gap: 8, marginTop: 10 },
  outlined: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  mt2: { marginTop: 2 },
  mt8: { marginTop: 8 },
  mt10: { marginTop: 10 },
  mt12: { marginTop: 12 },
  mt14: { marginTop: 14 },
});
