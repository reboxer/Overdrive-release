// Shared: what happens when a phone or the key comes and goes (.ra-rules-card). Nothing applies until Save rules,
// except the shared Bluetooth setting.
import React, { useContext } from 'react';
import { PageLookContext } from '@components/cards/changed';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import KeyFobPanel from './KeyFobPanel';
import {
  Card,
  ErrorBox,
  Field,
  Hint,
  NumberField,
  Pair,
  Rule,
  useWidth,
} from './parts';
import { actionsLocked, controls, say, type Draft } from './proximityDraft';
import {
  edit,
  setKeepBluetooth,
  setKeyFob,
  useProximity,
  type ProximityState,
} from './proximityStore';
import { ruleTexts } from './view/rules';
import SafeZones from './SafeZones';
import { useProximityLive } from './useProximityLive';
import type { LineArt } from '@components/icons/LineIcon';
import {
  LockOpenSmallIcon,
  LockSmallIcon,
  NoSignalIcon,
  ParkingIcon,
} from '@components/icons/lineIcons';
import {
  BellIcon,
  BluetoothIcon,
  ChartLineIcon,
  CheckIcon,
  ClockIcon,
  CloudIcon,
  FlaskConicalIcon,
  HeaterIcon,
  KeyIcon,
  LockIcon,
  LockKeyholeIcon,
  LockOpenIcon,
  PhoneOffIcon,
  SendIcon,
  SmartphoneIcon,
} from '@components/icons/lucide';

const SAVE_NOTE: Record<ProximityState['saveNote'], string> = {
  stored: 'settings_stored',
  saved: 'saved_on_vehicle',
  unsaved: 'unsaved',
  failed: 'save_failed',
};

type Flag = {
  [K in keyof Draft]: Draft[K] extends boolean ? K : never;
}[keyof Draft];

export default function RulesCard({
  onSave,
  onZones,
}: {
  onSave: () => void;
  /** Where the safe locations start in this card. */
  onZones: (y: number) => void;
}) {
  const t = usePageColors();
  const { phone } = useWidth();
  const { onePage: own } = useContext(PageLookContext);
  const navigation = useNavigation();
  const live = useProximityLive();
  const { saving, saveNote, saveError } = useProximity(
    useShallow(s => ({
      saving: s.saving,
      saveNote: s.saveNote,
      saveError: s.saveError,
    })),
  );
  if (!live) return null;
  const { draft: d, status } = live;
  const can = controls(d, status, saving);
  const texts = ruleTexts(live);
  const rule = (
    key: Flag,
    icon: LineArt,
    title: string,
    desc: string,
    enabled: boolean,
    onChange = (v: boolean) => edit({ [key]: v }),
    more = '',
  ) => (
    <Rule
      mark={key}
      icon={icon}
      title={say(title)}
      desc={desc}
      more={more}
      value={d[key]}
      disabled={!enabled}
      onChange={onChange}
    />
  );
  const link = (key: string, route: string) => (
    <Text
      accessibilityRole="link"
      onPress={() => navigation.navigate(route as never)}
      style={[styles.link, { color: t.primary }]}
    >
      {say(key)}
    </Text>
  );
  const line = [styles.section, { borderTopColor: t.outlineVariant }];
  return (
    <Card eyebrow="eyebrow_actions" title={say('rules_title')}>
      <View style={styles.body}>
        <View
          style={[
            styles.preview,
            { backgroundColor: t.card, borderColor: t.outlineVariant },
          ]}
        >
          {rule(
            'preview',
            ChartLineIcon,
            'monitor_preview',
            say('monitor_preview_desc'),
            can.any,
          )}
        </View>
        {actionsLocked(status) && (
          <ErrorBox text={say('actions_locked_warning')} />
        )}
        <Pair>
          {rule(
            'unlock',
            LockOpenIcon,
            'automatic_unlock',
            texts.unlock,
            can.action,
          )}
          {rule('lock', LockIcon, 'automatic_lock', texts.lock, can.action)}
        </Pair>
        {texts.awayFirst &&
          rule(
            'awayFirst',
            NoSignalIcon,
            'sealion7_walk_away',
            say(own ? 'bluetooth_walk_away_own' : 'bluetooth_walk_away_desc'),
            can.any,
          )}
        {texts.poweredParked &&
          rule(
            'poweredParked',
            ParkingIcon,
            'powered_parked',
            say('powered_parked_desc'),
            can.any,
            undefined,
            texts.poweredMissing,
          )}
        {texts.poweredParked &&
          texts.consents &&
          rule(
            'poweredReturn',
            LockOpenIcon,
            'powered_return_unlock',
            say('powered_return_unlock_desc'),
            can.poweredReturn,
          )}
        {texts.preheat &&
          rule(
            'preheat',
            HeaterIcon,
            'preheat_unlock',
            say('preheat_unlock_detail'),
            can.preheat,
          )}
        {texts.preheat &&
          texts.consents &&
          rule(
            'preheatCloud',
            CloudIcon,
            'preheat_cloud_unlock',
            say('preheat_cloud_unlock_detail'),
            can.preheatCloud,
          )}
        {d.advanced && (
          <>
            <Field label={say('unlock_trigger')} style={styles.narrow}>
              <SelectField
                small
                stretch
                label={say('unlock_trigger')}
                disabled={!can.unlockTrigger}
                value={d.unlockWhenNear ? 'near' : 'away_to_near'}
                onChange={v => edit({ unlockWhenNear: v === 'near' })}
                options={['away_to_near', 'near'].map(value => ({
                  value,
                  label: say(`unlock_trigger_${value}`),
                }))}
              />
            </Field>
            <Hint text={texts.trigger} />
            {rule(
              'confirmWithVehicle',
              CheckIcon,
              'confirm_with_vehicle',
              say('confirm_with_vehicle_desc'),
              can.action,
            )}
          </>
        )}
        {rule(
          'cloudFallback',
          CloudIcon,
          'cloud_fallback',
          say('cloud_fallback_desc'),
          can.any,
        )}
        <View style={line}>
          {rule(
            'keyFob',
            KeyIcon,
            'keyfob_approach',
            say('keyfob_priority_approach_desc'),
            can.keyFob,
            setKeyFob,
          )}
        </View>
        {texts.d50f && (
          <>
            {rule(
              'd50f',
              FlaskConicalIcon,
              'keyfob_d50f_experiment',
              say('keyfob_d50f_experiment_desc'),
              can.any,
            )}
            {rule(
              'd50fLock',
              LockSmallIcon,
              'keyfob_d50f_lock',
              say('keyfob_d50f_lock_desc'),
              can.d50fLock,
            )}
          </>
        )}
        {texts.di5Probe &&
          rule(
            'di5Probe',
            FlaskConicalIcon,
            'keyfob_di5_probe',
            say('keyfob_di5_probe_desc'),
            can.any,
          )}
        {d.advanced &&
          rule(
            'keyFobUnlockNear',
            LockOpenSmallIcon,
            'keyfob_unlock_on_detection',
            say('keyfob_unlock_on_detection_desc'),
            can.keyFobUnlockNear,
          )}
        {rule(
          'keyFobLock',
          LockSmallIcon,
          'keyfob_lock',
          texts.keyFobLock,
          can.keyFobLock,
        )}
        {d.advanced &&
          rule(
            'lockWaits',
            ClockIcon,
            'lock_waits_for_key_absence',
            say('lock_waits_for_key_absence_desc'),
            can.keyFobLockDetail,
          )}
        {rule(
          'phonePriority',
          SmartphoneIcon,
          'phone_priority',
          say('phone_priority_desc'),
          can.phonePriority,
        )}
        {rule(
          'lockWithKeyInside',
          LockKeyholeIcon,
          'lock_with_key_inside',
          say('lock_with_key_inside_desc'),
          can.lockWithKeyInside,
        )}
        {d.advanced && (
          <>
            <NumberField
              label={say('keyfob_lock_window')}
              value={d.keyFobWindow}
              disabled={!can.keyFobLockDetail}
              onChange={v => edit({ keyFobWindow: v })}
              style={styles.narrow}
            />
            <Hint text={say('keyfob_lock_window_hint')} />
            <Field label={say('keyfob_lock_samples')} style={styles.narrow}>
              <SelectField
                small
                stretch
                label={say('keyfob_lock_samples')}
                disabled={!can.keyFobLockDetail}
                value={d.keyFobSamples}
                onChange={v => edit({ keyFobSamples: v })}
                options={[1, 2, 3].map(value => ({
                  value,
                  label: String(value),
                }))}
              />
            </Field>
            <Hint text={say('keyfob_lock_samples_hint')} />
          </>
        )}
        <KeyFobPanel />
        <View onLayout={e => onZones(e.nativeEvent.layout.y)}>
          <SafeZones />
        </View>
        <View style={line}>
          <Rule
            icon={BluetoothIcon}
            title={say('bluetooth_shared')}
            desc={say('bluetooth_shared_keyfob_desc')}
            more={say('parked_bluetooth_audio_warning')}
            value={status.config?.keepBluetoothOn === true}
            disabled={saving}
            onChange={setKeepBluetooth}
          />
        </View>
        {rule(
          'audioOnPhone',
          PhoneOffIcon,
          'parked_phone_audio_off',
          say('parked_phone_audio_off_desc'),
          can.any,
        )}
        <View style={line}>
          <Text style={[styles.title, { color: t.onSurface }]}>
            {say('alerts_title')}
          </Text>
          <Hint text={say('alerts_desc')} />
        </View>
        <Pair>
          {rule(
            'notifyPush',
            BellIcon,
            'priority_push',
            say('priority_push_desc'),
            can.action,
          )}
          {rule(
            'notifyTelegram',
            SendIcon,
            'priority_telegram',
            say('priority_telegram_desc'),
            can.action,
          )}
        </Pair>
        <View style={styles.links}>
          {link('notification_settings_link', 'notifications')}
          {link('telegram_settings_link', 'telegram')}
          <Hint text={say('alerts_master_off')} style={styles.end} />
        </View>
        <Text
          style={[
            styles.summary,
            { color: t.tertiary, backgroundColor: t.tertiarySoft },
          ]}
        >
          {texts.summary}
        </Text>
        <View style={[styles.save, phone && styles.savePhone]}>
          <View style={styles.saveText}>
            <Hint text={say(SAVE_NOTE[saveNote])} />
            {!!saveError && (
              <Text
                accessibilityRole="alert"
                style={[styles.saveError, { color: t.bad }]}
              >
                {saveError}
              </Text>
            )}
          </View>
          <WButton
            label={say('save_rules')}
            disabled={saving}
            onPress={onSave}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, marginTop: 20 },
  preview: { padding: 16, borderWidth: 1, borderRadius: 12 },
  narrow: { width: '100%', maxWidth: 360 },
  section: { gap: 6, paddingTop: 16, borderTopWidth: 1 },
  title: { fontSize: 12, fontWeight: '500' },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 20,
  },
  link: { fontSize: 10, paddingVertical: 4 },
  end: { marginStart: 'auto' },
  summary: {
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: 8,
    overflow: 'hidden',
    fontSize: 10,
    lineHeight: 16,
  },
  save: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  savePhone: { alignItems: 'flex-start', gap: 12 },
  saveText: { flex: 1, gap: 6 },
  saveError: { fontSize: 12, lineHeight: 18 },
});
