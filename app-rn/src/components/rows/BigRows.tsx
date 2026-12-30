// Shared: the large rows of the new interface's one-page settings (one-page.css): a main switch with what it is doing,
// what stops it with the one button that fixes it, and plain rows.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import WButton from '@components/buttons/WButton';
import Toggle from '@components/forms/Toggle';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { ChevronDownIcon, ChevronRightIcon } from '@components/icons/lucide';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { useTile } from '@theme/surface';

const CAR = sizes.button.height > 48;

/** The rows' card; `on` lights it like a status card. */
export function BigCard({
  on = false,
  children,
}: {
  on?: boolean;
  children: React.ReactNode;
}) {
  const tile = useTile(on);
  return <View style={[styles.card, tile]}>{children}</View>;
}

export interface BigSwitch {
  value: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}

/** A row's right end: a switch, or what is set there now with the way to it. */
interface RowProps {
  icon?: LineArt;
  name: string;
  /** Under the name. */
  note?: string;
  toggle?: BigSwitch;
  value?: string;
  onPress?: () => void;
  /** Its press does something here, instead of leading elsewhere. */
  action?: boolean;
  /** Its press opens the rows under it: whether they show. */
  expanded?: boolean;
  disabled?: boolean;
  /** No line above it. */
  first?: boolean;
  /** Belongs to the switch above it. */
  sub?: boolean;
  children?: React.ReactNode;
}

export function BigRow({
  icon,
  name,
  note,
  toggle,
  value,
  onPress,
  action = false,
  expanded,
  disabled = false,
  first = false,
  sub = false,
  children,
}: RowProps) {
  const t = usePageColors();
  const fs = sizes.fs.body;
  const flip = toggle && (() => toggle.onChange(!toggle.value));
  const press = onPress ?? (toggle?.disabled ? undefined : flip);
  return (
    <Pressable
      accessible={!toggle && !children}
      accessibilityRole={
        !onPress
          ? undefined
          : action || expanded !== undefined
          ? 'button'
          : 'link'
      }
      accessibilityState={{ expanded, disabled }}
      disabled={!press || disabled}
      tabIndex={toggle ? -1 : undefined}
      onPress={press}
      style={({ pressed }) => [
        styles.row,
        { minHeight: sub ? 56 : CAR ? 58 : 72 },
        !first && [styles.line, { borderTopColor: t.hairline }],
        sub && styles.sub,
        pressed && !!onPress && { backgroundColor: t.press },
      ]}
    >
      {icon && (
        <View style={styles.icon}>
          <LineIcon icon={icon} size={24} color={t.onSurfaceVariant} />
        </View>
      )}
      <View style={styles.text}>
        <Text
          style={[
            sub ? styles.plain : styles.name,
            { color: t.onSurface, fontSize: fs, lineHeight: fs * 1.35 },
          ]}
        >
          {name}
        </Text>
        {!!note && (
          <Text
            style={[
              styles.note,
              {
                color: t.onSurfaceVariant,
                fontSize: sizes.fs.label,
                lineHeight: sizes.fs.label * 1.45,
              },
            ]}
          >
            {note}
          </Text>
        )}
      </View>
      {value !== undefined && (
        <Text
          style={[styles.value, { color: t.onSurfaceVariant, fontSize: fs }]}
        >
          {value}
        </Text>
      )}
      {children}
      {toggle && (
        <View style={styles.end}>
          <Toggle label={name} {...toggle} />
        </View>
      )}
      {onPress && !toggle && !action && (
        <View style={styles.arrow}>
          <LineIcon
            icon={expanded ? ChevronDownIcon : ChevronRightIcon}
            size={20}
            color={t.onSurfaceVariant}
          />
        </View>
      )}
    </Pressable>
  );
}

/** The page's one switch, with a line saying what it is doing. */
export function MainRow({
  icon,
  name,
  state,
  toggle,
  on = toggle?.value,
  fault = false,
}: {
  icon: LineArt;
  name: string;
  state: string;
  /** Lit; as its switch without this. */
  on?: boolean;
  /** On, but something stops it. */
  fault?: boolean;
  toggle?: BigSwitch;
}) {
  const t = usePageColors();
  const [back, ink] = !on
    ? [t.wellStrong, t.onSurfaceVariant]
    : fault
    ? [t.badSoft, t.bad]
    : [t.primary, t.onPrimary];
  return (
    <Pressable
      accessible={false}
      disabled={!toggle || toggle.disabled}
      tabIndex={-1}
      onPress={() => toggle?.onChange(!toggle.value)}
      style={[styles.row, { minHeight: CAR ? 84 : 112 }]}
    >
      <View style={[styles.chip, { backgroundColor: back }]}>
        <LineIcon icon={icon} size={28} color={ink} />
      </View>
      <View style={styles.text}>
        <Text
          style={[
            styles.name,
            { color: t.onSurface, fontSize: sizes.fs.title },
          ]}
        >
          {name}
        </Text>
        {!!state && (
          <Text
            accessibilityLiveRegion="polite"
            style={[
              styles.state,
              {
                color: t.onSurfaceVariant,
                fontSize: sizes.fs.body,
                lineHeight: sizes.fs.body * 1.35,
              },
            ]}
          >
            {state}
          </Text>
        )}
      </View>
      {toggle && (
        <View style={styles.end}>
          <Toggle label={name} {...toggle} />
        </View>
      )}
    </Pressable>
  );
}

/** What stops it, with the one button that fixes it. */
export function FixRow({
  text,
  button,
  onPress,
  disabled,
}: {
  text: string;
  button?: string;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const t = usePageColors();
  const phone = useCompact();
  const fs = sizes.fs.body;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.fix,
        phone && styles.fixPhone,
        { backgroundColor: t.warningSoft },
      ]}
    >
      <Text
        style={[
          !phone && styles.text,
          { color: t.onSurface, fontSize: fs, lineHeight: fs * 1.4 },
        ]}
      >
        {text}
      </Text>
      {!!button && onPress && (
        <WButton
          label={button}
          full={phone}
          disabled={disabled}
          onPress={onPress}
        />
      )}
    </View>
  );
}

/** A line about the choice above it, with the way to what it needs. */
export function NoteLink({
  text,
  link,
  onPress,
}: {
  text: string;
  link: string;
  onPress: () => void;
}) {
  const t = usePageColors();
  const phone = useCompact();
  const fontSize = sizes.fs.body;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={[styles.noteLink, !phone && styles.noteUp]}
    >
      <Text style={[styles.text, { color: t.onSurfaceVariant, fontSize }]}>
        {text}
      </Text>
      <Text style={[styles.name, { color: t.primary, fontSize }]}>{link}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  noteUp: { marginTop: -16 },
  noteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 56,
    paddingHorizontal: 20,
  },
  card: { borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  line: { borderTopWidth: 1 },
  sub: { paddingStart: 64 },
  icon: { marginEnd: 20 },
  chip: {
    width: 56,
    height: 56,
    marginEnd: 20,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 0, paddingVertical: 8 },
  name: { fontWeight: '600' },
  plain: { fontWeight: '400' },
  note: { marginTop: 2 },
  state: { marginTop: 4 },
  value: { flexShrink: 1, marginStart: 16, textAlign: 'right' },
  end: { marginStart: 16 },
  arrow: { marginStart: 8 },
  fix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 12,
    paddingStart: 16,
    paddingEnd: 12,
    borderRadius: 12,
  },
  fixPhone: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
    padding: 16,
  },
});
