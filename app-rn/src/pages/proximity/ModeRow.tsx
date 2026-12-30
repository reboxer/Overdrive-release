// Shared: the switch for the owner's own signal settings: "Advanced mode" on the classic page.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useChanged } from '@components/cards/changed';
import Toggle from '@components/forms/Toggle';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { useWidth } from './parts';
import { say } from './proximityDraft';
import { setAdvanced, useProximity } from './proximityStore';

export default function ModeRow({ own = false }: { own?: boolean }) {
  const t = usePageColors();
  const { phone } = useWidth();
  const changed = useChanged('advanced');
  const { saving, advanced } = useProximity(
    useShallow(s => ({ saving: s.saving, advanced: !!s.draft?.advanced })),
  );
  const title = say(own ? 'own_signal_settings' : 'advanced_mode');
  return (
    <View style={styles.mode}>
      <View style={[styles.text, phone && styles.phone]}>
        <Text style={[styles.title, { color: t.onSurfaceVariant }]}>
          {changed ? `${title} · ${tr('ui_mode.custom_tag')}` : title}
        </Text>
        <Text style={[styles.desc, { color: t.outline }]}>
          {say('advanced_mode_desc')}
        </Text>
      </View>
      <Toggle
        size="normal"
        label={own ? title : say('advanced_mode_aria')}
        value={advanced}
        disabled={saving}
        onChange={setAdvanced}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 5,
    paddingHorizontal: 2,
  },
  text: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  phone: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  title: { fontSize: 11, fontWeight: '500' },
  desc: { flexShrink: 1, fontSize: 10 },
});
