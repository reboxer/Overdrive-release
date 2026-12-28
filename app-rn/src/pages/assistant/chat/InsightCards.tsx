// Shared: an insight written now, and the ones written every day or week.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { INSIGHT_MODES } from '@api/endpoints/genAi';
import AutoGrid from '@components/cards/AutoGrid';
import FormField, { FormGroup } from '@components/forms/FormField';
import SelectField from '@components/forms/SelectField';
import TimePicker from '@components/forms/TimePicker';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { gt } from '../assistantText';
import {
  editInsight,
  generateInsight,
  saveInsights,
  useGenAi,
} from '../genAiStore';
import { Actions, InlineNote } from '../parts';
import { ClockIcon } from '@components/icons/lucide';

const SPARK = '<path d="M12 3v18M3 12h18"/><path d="m5 5 14 14"/>';
const DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

const modes = () =>
  INSIGHT_MODES.map(value => ({ value, label: gt(`mode_${value}`) }));

function NowCard() {
  const { form, busy, ready } = useGenAi(
    useShallow(s => ({
      form: s.insight,
      busy: s.insightBusy,
      ready:
        !!s.status?.enabled &&
        !!s.status.configured &&
        !s.status.insightsGenerating,
    })),
  );
  return (
    <WCard icon={SPARK} title={gt('generate_insight')} style={styles.card}>
      <AutoGrid min={220} gap={16}>
        <FormGroup label={gt('insight_type')}>
          <SelectField
            stretch
            label={gt('insight_type')}
            options={modes()}
            value={form.nowMode}
            onChange={nowMode => editInsight({ nowMode })}
          />
        </FormGroup>
        <FormField
          label={gt('optional_focus')}
          value={form.nowPrompt}
          maxLength={600}
          onChangeText={nowPrompt => editInsight({ nowPrompt })}
        />
      </AutoGrid>
      <View style={styles.rows}>
        <SwitchRow
          last
          name={gt('notify_once')}
          desc={gt('notify_once_desc')}
          value={form.nowNotify}
          onChange={nowNotify => editInsight({ nowNotify })}
        />
      </View>
      <Actions>
        <WButton
          label={gt(busy ? 'generating' : 'generate_now')}
          disabled={busy || !ready}
          onPress={generateInsight}
        />
      </Actions>
    </WCard>
  );
}

function ScheduleCard() {
  const navigation = useNavigation();
  const { form, busy } = useGenAi(
    useShallow(s => ({
      form: s.insight,
      busy: s.insightBusy,
    })),
  );
  const off = form.insightSchedule === 'off';
  return (
    <WCard
      icon={ClockIcon}
      title={gt('dashboard_insights')}
      style={styles.card}
    >
      <SwitchRow
        last
        name={gt('show_on_dashboard')}
        desc={gt('show_on_dashboard_desc')}
        value={form.insightDashboard}
        onChange={insightDashboard => editInsight({ insightDashboard })}
      />
      <AutoGrid min={220} gap={16}>
        <FormGroup label={gt('frequency')}>
          <SelectField
            stretch
            label={gt('frequency')}
            options={(['off', 'daily', 'weekly'] as const).map(value => ({
              value,
              label: gt(`freq_${value}`),
            }))}
            value={form.insightSchedule}
            onChange={insightSchedule => editInsight({ insightSchedule })}
          />
        </FormGroup>
        <FormGroup label={gt('local_time')}>
          <TimePicker
            everyMinute
            label={gt('local_time')}
            hour={form.insightHour}
            min={form.insightMinute}
            disabled={off}
            onChange={(insightHour, insightMinute) =>
              editInsight({ insightHour, insightMinute })
            }
          />
        </FormGroup>
      </AutoGrid>
      {form.insightSchedule === 'weekly' && (
        <FormGroup label={gt('day')}>
          <SelectField
            stretch
            label={gt('day')}
            options={DAYS.map((d, i) => ({ value: i + 1, label: gt(d) }))}
            value={form.insightDay}
            onChange={insightDay => editInsight({ insightDay })}
          />
        </FormGroup>
      )}
      <FormGroup label={gt('schedule_type')}>
        <SelectField
          stretch
          label={gt('schedule_type')}
          options={modes()}
          value={form.insightMode}
          onChange={insightMode => editInsight({ insightMode })}
        />
      </FormGroup>
      <View style={styles.rows}>
        <SwitchRow
          last
          name={gt('notify_when_ready')}
          desc={gt('notify_when_ready_desc')}
          value={form.insightNotifications}
          onChange={insightNotifications =>
            editInsight({ insightNotifications })
          }
        />
      </View>
      <InlineNote text={gt('schedule_note')} />
      <Actions>
        <WButton
          label={gt(busy ? 'saving' : 'save_settings')}
          disabled={busy}
          onPress={saveInsights}
        />
        <WButton
          secondary
          label={gt('open_automations')}
          onPress={() => navigation.navigate('automations' as never)}
        />
      </Actions>
    </WCard>
  );
}

export default function InsightCards() {
  return (
    <AutoGrid min={400} gap={16}>
      <NowCard />
      <ScheduleCard />
    </AutoGrid>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1 },
  rows: { marginTop: 12 },
});
