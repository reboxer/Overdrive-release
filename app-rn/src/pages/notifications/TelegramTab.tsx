// Shared: which messages reach Telegram: the surveillance tiers and the kinds of event. Each switch saves itself.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import {
  getSurvTelegram,
  getTelegram,
  saveSurvTelegram,
  saveTelegramPrefs,
  type SurvTelegram,
  type SurvTelegramField,
  type TelegramPref,
  type TelegramReply,
  type TelegramStatus,
} from '@api/endpoints/telegram';
import { readAgain, showNow } from '@api/queries';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import InfoNote from '@components/feedback/InfoNote';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import Toggle from '@components/forms/Toggle';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { askedToSignIn, useSignInGate } from '@auth/signInGate';
import { SwitchRow } from '@components/rows/controlRows';
import { SendIcon } from '@components/icons/lucide';

/** With what an older car, which leaves the field out, does. */
const PREFS: [TelegramPref, string, boolean][] = [
  ['criticalAlerts', 'critical_alerts', true],
  ['connectivityUpdates', 'connectivity_updates', false],
  ['motionText', 'motion_text', true],
  ['videoUploads', 'video_uploads', false],
  ['tyreAlerts', 'tyre_alerts', true],
  ['loginAlerts', 'login_alerts', true],
  ['parkingMessages', 'parking_messages', true],
];
const TIERS: [SurvTelegramField, string][] = [
  ['telegramNotices', 'notice'],
  ['telegramAlerts', 'alert'],
  ['telegramCritical', 'critical'],
];

const SURV = ['telegram', 'surveillance'];
const BOT = ['telegram', 'messages'];
type Values = Record<string, boolean | undefined>;

export default function TelegramTab() {
  const t = useWebTokens();
  // Coming back from pairing the bot unlocks the tiers.
  const { data: surv, failed: noSurv } = useRead(SURV, getSurvTelegram);
  const { data: status, failed: noStatus } = useRead(BOT, getTelegram);
  const signIn = useSignInGate(s => s.needed);
  const failed = !signIn && (noSurv || noStatus);
  const [saving, setSaving] = useState<string[]>([]);

  const load = () => {
    readAgain(SURV);
    readAgain(BOT);
  };

  /** Shows the change at once and takes it back when the car refuses. */
  const save = async (
    field: string,
    on: boolean,
    put: (v: Values) => void,
    send: () => Promise<TelegramReply>,
  ) => {
    setSaving(s => [...s, field]);
    put({ [field]: on });
    try {
      const r = await send();
      if (!r?.success) throw new Error();
      showToast(tr('telegram.prefs_saved'), 'success');
    } catch (e) {
      put({ [field]: !on });
      if (!askedToSignIn(e))
        showToast(tr('telegram.prefs_save_failed'), 'error');
    } finally {
      setSaving(s => s.filter(f => f !== field));
    }
  };
  const survToggle = (field: SurvTelegramField, label: string) => (
    <Toggle
      label={label}
      value={!!surv?.[field]}
      disabled={!surv || !status?.paired || saving.includes(field)}
      onChange={on =>
        save(
          field,
          on,
          v => showNow<SurvTelegram>(SURV, s => ({ ...s, ...v })),
          () => saveSurvTelegram({ [field]: on }),
        )
      }
    />
  );
  const tierColor = [t.onSurfaceVariant, t.warning, t.danger];
  return (
    <WCard icon={SendIcon} title={tr('notif.telegram')}>
      <SettingDesc text={tr('notif.telegram_sub')} />
      {failed && (
        <View style={styles.failed}>
          <InfoNote warning text={tr('errors.load_failed')} />
          <View style={styles.start}>
            <WButton secondary label={tr('common.retry')} onPress={load} />
          </View>
        </View>
      )}
      <SettingRow
        name={tr('surveillance.telegram_two_stage')}
        desc={tr('surveillance.telegram_two_stage_desc')}
        control={survToggle(
          'telegramSendStartPing',
          tr('surveillance.telegram_two_stage'),
        )}
      />
      <View style={styles.caption}>
        <SettingDesc text={tr('surveillance.telegram_tiers_desc')} />
      </View>
      {status && !status.paired && (
        <InfoNote warning text={tr('surveillance.telegram_not_paired')} />
      )}
      {TIERS.map(([field, tier], i) => (
        <SettingRow
          key={field}
          dot={tierColor[i]}
          name={tr(`surveillance.tier_${tier}`)}
          desc={[tr(`surveillance.tier_${tier}_desc`)]}
          control={survToggle(field, tr(`surveillance.tier_${tier}`))}
        />
      ))}
      <View style={styles.caption}>
        <SettingDesc text={tr('notif.telegram_delivery_sub')} />
      </View>
      {PREFS.map(([field, text, normally], i) => (
        <SwitchRow
          key={field}
          last={i === PREFS.length - 1}
          name={tr(`telegram.${text}`)}
          desc={[tr(`telegram.${text}_desc`)]}
          value={!!status && (status[field] ?? normally)}
          disabled={!status || saving.includes(field)}
          onChange={on =>
            save(
              field,
              on,
              v => showNow<TelegramStatus>(BOT, s => ({ ...s, ...v })),
              () => saveTelegramPrefs({ [field]: on }),
            )
          }
        />
      ))}
    </WCard>
  );
}

const styles = StyleSheet.create({
  failed: { gap: 12, paddingBottom: 8 },
  start: { alignItems: 'flex-start' },
  caption: { paddingTop: 16 },
});
