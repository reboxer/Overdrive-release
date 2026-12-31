// Car: what the vehicle setup assistant's pages are made of (dialog_vehicle_setup.xml, item_vehicle_setup_row.xml).
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { Button } from 'react-native-paper';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';

interface PageButton {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

function PageAction({
  button,
  mode,
}: {
  button: PageButton | undefined;
  mode: 'text' | 'outlined' | 'contained';
}) {
  const t = useTheme();
  if (!button) return null;
  return (
    <Button
      mode={mode}
      disabled={button.disabled}
      onPress={button.onPress}
      buttonColor={mode === 'contained' ? t.primary : undefined}
      textColor={mode === 'contained' ? t.onPrimary : t.primary}
      style={[styles.button, mode !== 'text' && styles.wide]}
      labelStyle={[m3.labelLarge, styles.label]}
    >
      {button.label}
    </Button>
  );
}

/** Title, a part that scrolls, and the buttons: leave at the start, back and next at the end. */
export function Page({
  title,
  subtitle,
  leave,
  back,
  next,
  children,
}: {
  title: string;
  subtitle: string;
  leave?: PageButton;
  back?: PageButton;
  next?: PageButton;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  return (
    <View style={styles.page}>
      <Text
        accessibilityRole="header"
        style={[m3.headlineSmall, { color: t.onSurface }]}
      >
        {title}
      </Text>
      <Text
        style={[m3.bodyMedium, styles.subtitle, { color: t.onSurfaceVariant }]}
      >
        {subtitle}
      </Text>
      <ScrollView
        style={[
          styles.content,
          { height: height * (width > height ? 0.5 : 0.55) },
        ]}
      >
        {children}
      </ScrollView>
      <View style={styles.actions}>
        <PageAction button={leave} mode="text" />
        <View style={styles.flex} />
        <PageAction button={back} mode="outlined" />
        <PageAction button={next} mode="contained" />
      </View>
    </View>
  );
}

/** An icon, or how a step stands. */
export type RowMark = IconName | 'pending' | 'running';

function Mark({ mark }: { mark: RowMark }) {
  const t = useTheme();
  if (mark === 'running') return <Spinner instant />;
  if (mark === 'pending')
    return <View style={[styles.dot, { backgroundColor: t.outline }]} />;
  return <Icon name={mark} color={t.onSurfaceVariant} />;
}

export function Row({
  mark,
  title,
  detail,
  action,
}: {
  mark: RowMark;
  title: string;
  detail?: string | null;
  action?: PageButton;
}) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.mark}>
        <Mark mark={mark} />
      </View>
      <View style={styles.flex}>
        <Text style={[m3.bodyLarge, { color: t.onSurface }]}>{title}</Text>
        {!!detail && (
          <Text
            style={[m3.bodySmall, styles.detail, { color: t.onSurfaceVariant }]}
          >
            {detail}
          </Text>
        )}
      </View>
      <PageAction button={action} mode="text" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: {
    flexShrink: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  subtitle: { marginTop: 6 },
  content: { flexGrow: 0, flexShrink: 1, marginTop: 16 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    gap: 8,
  },
  button: { borderRadius: 20 },
  // Android's buttons are never narrower.
  wide: { minWidth: 88 },
  label: { marginHorizontal: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 6,
    gap: 16,
  },
  mark: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 24, height: 24, borderRadius: 12 },
  detail: { marginTop: 2 },
});
