// Car: what "Getting Started" is made of (dialog_setup_guide.xml).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';

/** A numbered step: its button goes away once it is done. */
export function StepCard({
  number,
  title,
  body,
  done,
  button,
  keepButton,
  busy,
  onPress,
  children,
}: {
  number: string;
  title: string;
  /** Translated already. */
  body: string;
  done: boolean;
  button: string;
  keepButton?: boolean;
  busy?: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: t.surfaceContainer }]}>
      <View style={styles.row}>
        <View style={[styles.pill, { backgroundColor: t.primaryContainer }]}>
          <Text
            style={[
              m3.labelMedium,
              styles.number,
              { color: t.onPrimaryContainer },
            ]}
          >
            {tr(number)}
          </Text>
        </View>
        <View style={styles.flex}>
          <Text
            style={[
              m3.titleMedium,
              { color: done ? t.onSurfaceVariant : t.onSurface },
            ]}
          >
            {tr(title)}
          </Text>
          <Text
            style={[m3.bodySmall, styles.body, { color: t.onSurfaceVariant }]}
          >
            {body}
          </Text>
        </View>
        <View
          style={styles.check}
          accessibilityLabel={
            done ? tr('onboarding.cd_step_completed') : undefined
          }
        >
          {done && <Icon name="check" color={t.primary} />}
        </View>
      </View>
      {(!done || keepButton) && (
        <Button
          mode="outlined"
          disabled={busy}
          onPress={onPress}
          textColor={t.primary}
          style={[styles.button, { borderColor: t.outline }]}
          contentStyle={styles.buttonContent}
          labelStyle={[m3.labelLarge, styles.label]}
        >
          {tr(button)}
        </Button>
      )}
      {children}
    </View>
  );
}

/** Something that helps some cars, with where to do it. */
export function Tip({
  icon,
  title,
  body,
  button,
  leaves,
  onPress,
}: {
  icon: IconName;
  title: string;
  body: string;
  button: string;
  /** The button goes to another page. */
  leaves?: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <View style={styles.tip}>
      <View style={styles.row}>
        <Icon name={icon} color={t.onSurfaceVariant} />
        <View style={styles.flex}>
          <Text style={[m3.labelLarge, { color: t.onSurface }]}>
            {tr(title)}
          </Text>
          <Text
            style={[m3.bodySmall, styles.body, { color: t.onSurfaceVariant }]}
          >
            {tr(body)}
          </Text>
        </View>
      </View>
      <Button
        mode="text"
        onPress={onPress}
        textColor={t.primary}
        icon={leaves ? arrow : undefined}
        style={styles.tipButton}
        contentStyle={styles.tipContent}
        labelStyle={[m3.labelLarge, styles.tipLabel]}
      >
        {tr(button)}
      </Button>
    </View>
  );
}

const arrow = ({ color }: { color: string }) => (
  <Icon name="arrow_outward" size={18} color={color} />
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: 16, borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  pill: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  number: { fontWeight: 'bold' },
  body: { marginTop: 2 },
  check: { width: 24, height: 24 },
  button: { marginTop: 16, marginBottom: 4, borderRadius: 8 },
  buttonContent: { height: 40 },
  label: { marginVertical: 0 },
  tip: { marginTop: 12 },
  tipButton: { alignSelf: 'flex-start', marginStart: 26, marginTop: 4 },
  tipContent: { flexDirection: 'row-reverse', height: 48 },
  tipLabel: { marginHorizontal: 12, marginVertical: 0 },
});
