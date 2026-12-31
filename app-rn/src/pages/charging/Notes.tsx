// Shared: the page's small notes: what "estimated" means, and why a charge's numbers are hidden.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ChargingSession } from '@api/endpoints/charging';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { alert } from '@components/dialog/dialog';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { isPoisoned } from './chargingFormat';
import { InfoIcon } from '@components/icons/lucide';

/** "Estimated values", opened by a tap. */
export function EstimateNote() {
  const t = usePageColors();
  const [open, setOpen] = useState(false);
  const fs = sizes.fs.label;
  return (
    <View style={[styles.estimate, { backgroundColor: t.well }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={[styles.head, { minHeight: sizes.button.height }]}
      >
        <Text style={[styles.title, { color: t.onSurface, fontSize: fs }]}>
          {tr('charge.estimated_values')}
        </Text>
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.title }}>
          {open ? '−' : '+'}
        </Text>
      </Pressable>
      {open && (
        <Text
          style={[
            styles.body,
            { color: t.onSurfaceVariant, fontSize: fs, lineHeight: fs * 1.5 },
          ]}
        >
          {tr('charge.estimated_explanation')}
        </Text>
      )}
    </View>
  );
}

/** short: the list's wording, which has its own badge for the calibration. */
export function QualityNote({
  session: s,
  short = false,
}: {
  session: ChargingSession;
  short?: boolean;
}) {
  const t = usePageColors();
  const hidden = isPoisoned(s);
  const candidate = !short && s.calibration?.qualified === true;
  if (!hidden && !candidate) return null;
  const text = [
    candidate && tr('charge.lfp_candidate_note'),
    hidden &&
      tr(`charge.${short ? 'quality_warning_short' : 'legacy_power_hidden'}`),
  ]
    .filter(Boolean)
    .join(' ');
  const size = sizes.button.height > 48 ? 56 : 44;
  return (
    <View
      style={[
        styles.warning,
        { backgroundColor: t.warningSoft },
        hidden && styles.withButton,
      ]}
    >
      <Text
        style={[
          styles.warningText,
          { color: t.onWarningSoft, fontSize: sizes.fs.caption },
        ]}
      >
        {text}
      </Text>
      {hidden && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('charge.quality_info_open')}
          onPress={() =>
            alert({
              title: tr('charge.quality_info_title'),
              message: tr('charge.quality_info_body'),
              closeLabel: tr('common.close'),
            })
          }
          style={[styles.info, { width: size, height: size }]}
        >
          <LineIcon icon={InfoIcon} size={18} color={t.onWarningSoft} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  estimate: { borderRadius: 14 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  title: { fontWeight: '600' },
  body: { paddingHorizontal: 16, paddingBottom: 14 },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  withButton: { paddingEnd: 0 },
  warningText: { flex: 1, paddingVertical: 8, fontWeight: '500' },
  info: { alignItems: 'center', justifyContent: 'center' },
});
