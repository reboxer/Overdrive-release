// Shared: "Custom settings active": in Simple mode, how many hidden settings differ from their default, with a button
// that shows just those.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import WButton from '@components/buttons/WButton';
import LineIcon from '@components/icons/LineIcon';
import { InfoIcon } from '@components/icons/lucide';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';

export default function CustomNote({
  count,
  tabs = [],
  shown,
  onToggle,
}: {
  /** Settings that differ from their default. */
  count: number;
  /** The names of the tabs that hold them, where the page has tabs. */
  tabs?: string[];
  /** They are on the page now. */
  shown: boolean;
  onToggle: (show: boolean) => void;
}) {
  const t = usePageColors();
  if (!useUiMode(isSimple) || !count) return null;
  return (
    <View style={[styles.note, { backgroundColor: t.well }]}>
      <LineIcon icon={InfoIcon} size={18} color={t.tertiary} />
      <Text
        style={[
          styles.text,
          {
            color: t.onSurfaceVariant,
            fontSize: sizes.fs.label,
            lineHeight: sizes.fs.label * 1.45,
          },
        ]}
      >
        <Text style={[styles.bold, { color: t.onSurface }]}>
          {tr('ui_mode.custom_title')}
        </Text>
        {` · ${tr('ui_mode.custom_count', { count })}`}
        {tabs.length > 0 && ` (${tabs.join(', ')})`}
      </Text>
      <WButton
        bare
        label={tr(shown ? 'ui_mode.custom_hide' : 'ui_mode.custom_show')}
        onPress={() => onToggle(!shown)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    paddingStart: 16,
    paddingEnd: 6,
    borderRadius: 12,
  },
  text: { flex: 1, minWidth: 0 },
  bold: { fontWeight: '600' },
});
