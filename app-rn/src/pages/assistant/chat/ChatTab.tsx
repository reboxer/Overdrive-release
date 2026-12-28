// Shared: the Assistant tab: ready-made questions, the conversation, what the car learned, and insights.
import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import WCard from '@components/cards/WCard';
import { gt } from '../assistantText';
import { pickQuickAction } from './chatStore';
import Composer, { useCanAsk } from './Composer';
import Conversation from './Conversation';
import InsightCards from './InsightCards';
import LocalCards from './LocalCards';

/** What an answer is based on, and the question's texts (genai.chip_*). */
const QUICK: [mode: string, chip: string][] = [
  ['vehicle_history', 'chip_vehicle_history'],
  ['current_vehicle', 'chip_current_vehicle'],
  ['latest_trip', 'chip_latest_trip'],
  ['trip_comparison', 'chip_more_battery'],
  ['recent_events', 'chip_summarize_events'],
  ['roadsense', 'chip_roadsense'],
  ['charging', 'chip_charging'],
  ['diagnostics', 'chip_diagnostics'],
  ['diagnostic_logs', 'chip_analyze_logs'],
  ['automation_diagnostics', 'chip_diagnose_automation'],
  ['vehicle_action', 'chip_control_vehicle'],
  ['automation_draft', 'chip_create_automation'],
  ['community_search', 'chip_find_automation'],
];

function QuickActions() {
  const t = useWebTokens();
  const can = useCanAsk();
  const compact = useCompact();
  const car = sizes.button.height > 48;
  const chips = QUICK.map(([mode, chip]) => (
    <Pressable
      key={mode}
      accessibilityRole="button"
      accessibilityState={{ disabled: !can }}
      disabled={!can}
      onPress={() => pickQuickAction(mode, chip)}
      style={[
        styles.chip,
        car ? styles.chipCar : styles.chipWeb,
        { backgroundColor: t.cssWell },
        !can && styles.off,
      ]}
    >
      <Text
        style={[
          styles.chipText,
          {
            color: t.onSurfaceVariant,
            fontSize: car ? sizes.fs.body : sizes.fs.label,
          },
        ]}
      >
        {gt(chip)}
      </Text>
    </Pressable>
  ));
  // A mouse can't swipe a row.
  return Platform.OS === 'web' && !compact ? (
    <View
      accessibilityLabel={gt('aria_quick_actions')}
      style={[styles.chips, styles.wrap]}
    >
      {chips}
    </View>
  ) : (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityLabel={gt('aria_quick_actions')}
      contentContainerStyle={styles.chips}
    >
      {chips}
    </ScrollView>
  );
}

export default function ChatTab() {
  return (
    <>
      <QuickActions />
      <WCard>
        <Conversation />
        <Composer />
      </WCard>
      <LocalCards />
      <InsightCards />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: 8 },
  wrap: { flexWrap: 'wrap' },
  chip: { justifyContent: 'center', borderRadius: 999 },
  chipWeb: { height: 44, paddingHorizontal: 16 },
  chipCar: { height: 56, paddingHorizontal: 20 },
  chipText: { fontWeight: '600' },
  off: { opacity: 0.5 },
});
