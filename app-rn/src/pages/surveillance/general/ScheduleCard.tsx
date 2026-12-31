// Shared: when surveillance runs.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import StatusBadge from '@components/feedback/StatusBadge';
import TimePicker from '@components/forms/TimePicker';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import SettingHint from '@components/rows/SettingHint';
import { tr } from '@i18n/useT';
import { SwitchRow } from '@components/rows/controlRows';
import {
  hhmm,
  overnight,
  ruleError,
  schedule,
  scheduleSummary,
} from '../survGeneral';
import { useSurv } from '../survStore';
import { Caption } from './parts';
import { weekdays } from '@i18n/dateText';
import {
  ClockIcon,
  MoonIcon,
  TriangleExclamationPointIcon,
} from '@components/icons/lucide';

export function ScheduleCard() {
  const t = usePageColors();
  const s = useSurv(s => s.schedule);
  const editing =
    s.savedJson !== null &&
    JSON.stringify({ en: s.enabled, rules: s.rules }) !== s.savedJson;
  const badge = editing
    ? {
        state: s.enabled ? ('active' as const) : ('inactive' as const),
        text: s.enabled ? tr('roi.editing') : tr('status.off'),
      }
    : {
        state: s.savedEnabled ? ('active' as const) : ('inactive' as const),
        text: s.savedEnabled ? tr('roi.badge_on') : tr('roi.badge_off'),
      };
  const summary = scheduleSummary(s);
  const bad = s.enabled && s.rules.some(ruleError);
  return (
    <WCard
      icon={ClockIcon}
      title={tr('surveillance.schedule_title')}
      headerEnd={<StatusBadge state={badge.state} text={badge.text} />}
    >
      <SwitchRow
        last
        mark="schedule"
        name={tr('surveillance.schedule_enable')}
        desc={tr('surveillance.schedule_enable_desc')}
        value={s.enabled}
        onChange={v => schedule.toggle(v)}
      />
      {(s.enabled || s.rules.length > 0) && (
        <View>
          <SettingHint text={tr('surveillance.schedule_hint')} />
          {s.rules.map((r, i) => {
            const err = ruleError(r);
            return (
              <View
                key={i}
                style={[
                  styles.rule,
                  { backgroundColor: t.well, borderColor: t.outlineVariant },
                ]}
              >
                <View style={styles.ruleHead}>
                  <Text
                    style={[
                      styles.ruleLabel,
                      { color: t.onSurface, fontSize: sizes.fs.body },
                    ]}
                  >
                    {tr('roi.window_n', { n: i + 1 })}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => schedule.removeRule(i)}
                    hitSlop={8}
                  >
                    <Text
                      style={{
                        color: t.bad,
                        fontSize: sizes.fs.label,
                        fontWeight: '600',
                      }}
                    >
                      {tr('roi.remove')}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.days}>
                  {weekdays().map((d, di) => {
                    const on = r.days.includes(di);
                    return (
                      <Pressable
                        key={d}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        onPress={() => schedule.toggleDay(i, di)}
                        style={[
                          styles.day,
                          { minHeight: sizes.button.height * 0.8 },
                          on
                            ? { backgroundColor: t.primary }
                            : { backgroundColor: t.wellStrong },
                        ]}
                      >
                        <Text
                          style={{
                            color: on ? t.onPrimary : t.onSurfaceVariant,
                            fontSize: sizes.fs.label,
                            fontWeight: '600',
                          }}
                        >
                          {d}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={styles.times}>
                  <Text
                    style={{
                      color: t.onSurfaceVariant,
                      fontSize: sizes.fs.label,
                    }}
                  >
                    {tr('roi.from')}
                  </Text>
                  <TimePicker
                    label={tr('roi.from')}
                    hour={r.startHour}
                    min={r.startMin}
                    onChange={(h, m) =>
                      schedule.updateRule(i, { startHour: h, startMin: m })
                    }
                  />
                  <Text
                    style={{
                      color: t.onSurfaceVariant,
                      fontSize: sizes.fs.label,
                    }}
                  >
                    {tr('roi.to')}
                  </Text>
                  <TimePicker
                    label={tr('roi.to')}
                    hour={r.endHour}
                    min={r.endMin}
                    onChange={(h, m) =>
                      schedule.updateRule(i, { endHour: h, endMin: m })
                    }
                  />
                </View>
                {err ? (
                  <View style={styles.note}>
                    <LineIcon
                      icon={TriangleExclamationPointIcon}
                      size={16}
                      color={t.bad}
                    />
                    <Caption text={err} color={t.bad} />
                  </View>
                ) : overnight(r) ? (
                  <View style={styles.note}>
                    <LineIcon icon={MoonIcon} size={16} color={t.tertiary} />
                    <Caption
                      text={tr('roi.overnight', {
                        start: hhmm(r.startHour, r.startMin),
                        end: hhmm(r.endHour, r.endMin),
                      })}
                      color={t.tertiary}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
          <View style={styles.gapTop}>
            <WButton
              secondary
              full
              label={tr('surveillance.schedule_add_window')}
              onPress={() => schedule.addRule()}
            />
          </View>
          <View style={styles.gapTop}>
            <WButton
              full
              label={tr('surveillance.schedule_save')}
              disabled={bad || s.saving}
              onPress={() => schedule.save()}
            />
          </View>
          <Caption
            text={summary.text}
            color={
              summary.tone === 'ok'
                ? t.online
                : summary.tone === 'warn'
                ? t.warning
                : t.outline
            }
          />
        </View>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  rule: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
    gap: 10,
  },
  ruleHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ruleLabel: { fontWeight: '600' },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: {
    minWidth: 52,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  times: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gapTop: { marginTop: 12 },
});
