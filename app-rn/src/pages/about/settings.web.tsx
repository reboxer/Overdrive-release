// Browser: About's settings: screenshot privacy, and how much the logs hold.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { QueryKey } from '@tanstack/react-query';
import { getPrivacyMode, savePrivacyMode } from '@api/endpoints/about';
import {
  getLogDetail,
  LOG_LEVELS,
  saveLogDetail,
  type LogLevel,
} from '@api/endpoints/logs';
import { put } from '@api/queries';
import SectionLabel from '@components/cards/SectionLabel';
import SelectField from '@components/forms/SelectField';
import Toggle from '@components/forms/Toggle';
import { setPrivacy } from '@hooks/carSettings';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';

/** After a failed save it is locked until the car has been asked again. */
function useSetting<T extends { writable?: boolean }>(
  key: QueryKey,
  read: () => Promise<T>,
) {
  const { data, failed } = useRead(key, read, { every: false });
  const [saving, setSaving] = useState(false);
  const [lost, setLost] = useState<T>();
  const unsaved = !!data && lost === data;
  return {
    data,
    failed,
    unsaved,
    locked: !data?.writable || saving || failed || unsaved,
    save: async (change: () => Promise<T>) => {
      setSaving(true);
      try {
        put(key, { ...data, ...(await change()) });
      } catch {
        setLost(data ?? undefined);
      }
      setSaving(false);
    },
  };
}

function Section({
  title,
  hint,
  notes,
  children,
}: {
  title: string;
  hint: string;
  notes: (string | false)[];
  children: React.ReactNode;
}) {
  const t = usePageColors();
  return (
    <View style={styles.section}>
      <SectionLabel minor title={title} sub={hint} />
      <View style={styles.control}>{children}</View>
      {notes.filter(Boolean).map(note => (
        <Text
          key={String(note)}
          accessibilityLiveRegion="polite"
          style={[styles.note, { color: t.onSurfaceVariant }]}
        >
          {note}
        </Text>
      ))}
    </View>
  );
}

export function PrivacySetting() {
  const s = useSetting(['privacy-mode'], async () => {
    const mode = await getPrivacyMode();
    setPrivacy(mode.enabled);
    return mode;
  });
  if (!s.data) return null;
  const say = (key: string) => tr(`about.screenshot_privacy_${key}`);
  return (
    <Section
      title={say('title')}
      hint={say('hint')}
      notes={[
        !s.data.writable && say('read_only'),
        s.failed && say('load_failed'),
        s.unsaved && say('save_failed'),
      ]}
    >
      <Toggle
        label={say('title')}
        value={s.data.enabled}
        disabled={s.locked}
        onChange={on =>
          s.save(async () => {
            const mode = await savePrivacyMode(on);
            setPrivacy(mode.enabled);
            return mode;
          })
        }
      />
    </Section>
  );
}

const NOTES: Partial<Record<LogLevel, string>> = {
  DEBUG: 'verbose',
  WARN: 'quiet',
  ERROR: 'quiet',
};

export function LogDetail() {
  const s = useSetting(['log-detail'], getLogDetail);
  const level = s.data && (s.data.savedLevel || s.data.minLevel);
  if (!level) return null;
  const say = (key: string) => tr(`logs.level_${key}`);
  const note = NOTES[level];
  return (
    <Section
      title={say('title')}
      hint={say('hint')}
      notes={[
        !!note && say(note),
        !s.data?.writable && say('read_only'),
        s.failed && say('load_failed'),
        s.unsaved && say('save_failed'),
      ]}
    >
      <SelectField
        label={say('title')}
        options={LOG_LEVELS.map(value => ({
          value,
          label: say(value.toLowerCase()),
        }))}
        value={level}
        disabled={s.locked}
        onChange={minLevel =>
          s.save(async () => ({
            ...(await saveLogDetail(minLevel)),
            savedLevel: minLevel,
          }))
        }
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 28 },
  control: { alignSelf: 'flex-start', minWidth: 160, marginTop: 10 },
  note: { marginTop: 10, marginHorizontal: 2, fontSize: 12, lineHeight: 18 },
});
