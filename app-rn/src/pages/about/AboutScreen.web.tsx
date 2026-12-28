// Browser: about.html.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { sizes } from '@theme/sizes';
import CreditLegend from './creditList/CreditLegend';
import CreditList from './creditList/CreditList';
import ActionRow from '@components/rows/ActionRow';
import InfoRows from './InfoRows';
import SectionLabel from '@components/cards/SectionLabel';
import SignInCard from '@auth/SignInCard';
import { backupLinks, supportLinks } from './aboutLinks';
import { exportSettings, restoreSettings } from './backup';
import { CONTRIBUTORS, SUPPORTERS } from './credits';
import SendLogs from './SendLogs.web';
import { useVehicleInfo } from './useVehicleInfo';
import { tr } from '@i18n/useT';
import type { ActionRowProps } from '@components/rows/actionRowTypes';

const MONO = 'ui-monospace, "SF Mono", "Roboto Mono", monospace';

function LinkList({ links }: { links: ActionRowProps[] }) {
  return (
    <View style={styles.links}>
      {links.map(l => (
        <ActionRow key={l.title} {...l} />
      ))}
    </View>
  );
}

/** "Include trip history" under the backup cards. */
function TripsOption({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useTheme().web;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={() => onChange(!on)}
      style={styles.option}
    >
      <View
        style={[
          styles.check,
          on
            ? { backgroundColor: t.primary, borderColor: t.primary }
            : { borderColor: t.muted },
        ]}
      >
        {on && <Text style={[styles.tick, { color: t.onPrimary }]}>✓</Text>}
      </View>
      <View style={styles.optionCopy}>
        <Text style={[styles.optionTitle, { color: t.text }]}>
          {tr('backup.trips_opt_title')}
        </Text>
        <Text style={[styles.optionDesc, { color: t.sub }]}>
          {tr('backup.trips_opt_desc')}
        </Text>
      </View>
    </Pressable>
  );
}

function Backup() {
  const [trips, setTrips] = useState(false);
  const [exporting, setExporting] = useState(false);
  const save = async () => {
    setExporting(true);
    await exportSettings(trips);
    setExporting(false);
  };
  return (
    <View style={styles.section}>
      <SectionLabel
        minor
        title={tr('backup.section_title')}
        sub={tr('backup.section_sub')}
      />
      <LinkList links={backupLinks(exporting, save, restoreSettings)} />
      <TripsOption on={trips} onChange={setTrips} />
    </View>
  );
}

export default function AboutScreen({ header }: { header: React.ReactNode }) {
  const t = useTheme().web;
  const vehicle = useVehicleInfo({
    labels: {
      firmware: tr('about.vehicle_firmware'),
      dsp: tr('about.vehicle_dsp'),
      mcu: tr('about.vehicle_mcu'),
      android: tr('about.vehicle_android'),
      securityPatch: tr('about.vehicle_security_patch'),
      headUnit: tr('about.vehicle_head_unit'),
    },
    loading: '—',
    unavailable: tr('about.vehicle_unavailable'),
  });
  const muted = { color: t.muted };
  return (
    <ScrollView style={{ backgroundColor: t.body }}>
      {header}
      <View style={[styles.body, { paddingHorizontal: sizes.pagePadH }]}>
        <View style={styles.section}>
          <SectionLabel
            minor
            title={tr('about.vehicle_title')}
            sub={tr('about.vehicle_sub')}
          />
          {vehicle.status === 'signin' ? (
            <SignInCard onSignedIn={vehicle.retry} />
          ) : (
            <InfoRows rows={vehicle.rows} />
          )}
          {vehicle.status !== 'ready' && vehicle.status !== 'signin' && (
            <Text style={[styles.note, muted]}>
              {vehicle.status === 'failed'
                ? tr('about.vehicle_load_failed')
                : tr('about.vehicle_loading')}
            </Text>
          )}
          <Text style={[styles.note, muted]}>
            {tr('about.vehicle_vin_private')}
          </Text>
        </View>

        <View style={styles.section}>
          <SectionLabel
            title={tr('about.support.section')}
            sub={tr('about.thanks_subtitle')}
          />
        </View>

        <View style={styles.section}>
          <SectionLabel
            minor
            title={tr('about.contributors_title')}
            sub={tr('about.contributors_sub')}
          />
          <CreditList people={CONTRIBUTORS} />
        </View>

        <View style={styles.section}>
          <SectionLabel
            minor
            title={tr('about.supporters_title')}
            sub={tr('about.supporters_sub')}
          />
          <CreditList people={SUPPORTERS} />
          <CreditLegend
            people={SUPPORTERS}
            color={t.muted}
            chipBg={t.hairline}
            mono={MONO}
          />
        </View>

        <Backup />

        <SendLogs />

        <View style={styles.section}>
          <LinkList links={supportLinks()} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: {
    width: '100%',
    maxWidth: 720 + 2 * 24,
    alignSelf: 'center',
    paddingBottom: 24,
  },
  section: { marginBottom: 28 },
  note: { marginTop: 10, marginHorizontal: 2, fontSize: 12, lineHeight: 18 },
  links: { gap: 12, marginTop: 6 },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 14,
    paddingHorizontal: 4,
  },
  check: {
    width: 20,
    height: 20,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: { fontSize: 13, fontWeight: '700', lineHeight: 15 },
  optionCopy: { flex: 1 },
  optionTitle: { fontSize: 14, fontWeight: '600' },
  optionDesc: { marginTop: 2, fontSize: 12, lineHeight: 18 },
});
