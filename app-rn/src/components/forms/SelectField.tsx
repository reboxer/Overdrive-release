// Shared: a drop-down (.select-control): shows the chosen label; a tap opens the options under it.
import React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { sizes } from '@theme/sizes';
import DropMenu from '@components/buttons/DropMenu';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import { CheckIcon, ChevronDownIcon } from '@components/icons/lucide';

/**
 * From here on (countries) only the rows in view are drawn. Not in the browser: it has no need to, and the menu grows as
 * it opens, so the list would measure it too narrow.
 */
const LONG = 30;

export interface SelectFieldProps<V extends string | number> {
  /** group: a heading above the first option that has it. */
  options: { value: V; label: string; group?: string }[];
  value: V;
  onChange: (value: V) => void;
  disabled?: boolean;
  /** Fixed width (time pickers); otherwise sized like the page's selects. */
  width?: number;
  label?: string;
  /** A rounded chip with this icon instead (.app-chip), as wide as its text. */
  chip?: { icon: LineArt; height: number };
  /** Fills the column (width:100%). */
  stretch?: boolean;
  /** Shown until something is chosen. */
  placeholder?: string;
  /** Outlined in red. */
  invalid?: boolean;
}

export default function SelectField<V extends string | number>({
  options,
  value,
  onChange,
  disabled = false,
  width,
  label,
  chip,
  stretch = false,
  placeholder,
  invalid = false,
}: SelectFieldProps<V>) {
  const t = useWebTokens();
  const compact = useCompact();
  const current = options.find(o => o.value === value);
  const fs = sizes.fs.body;
  const long = Platform.OS !== 'web' && options.length > LONG;
  return (
    <DropMenu
      width={width ? 112 : 240}
      ownScroll={long}
      trigger={(show, open) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled, expanded: open }}
          disabled={disabled}
          onPress={show}
          style={[
            styles.field,
            {
              minHeight: sizes.button.height,
              backgroundColor: t.cssWell,
              borderColor: invalid ? t.danger : t.outlineVariant,
            },
            chip
              ? [styles.chip, { minHeight: chip.height }]
              : width
              ? { width }
              : stretch
              ? styles.full
              : compact
              ? styles.fullOrBeside
              : styles.auto,
            disabled && styles.disabled,
          ]}
        >
          {chip && (
            <LineIcon icon={chip.icon} size={18} color={t.onSurfaceVariant} />
          )}
          <Text
            numberOfLines={1}
            style={[
              chip ? styles.chipText : styles.text,
              {
                color: current || !placeholder ? t.onSurface : t.outline,
                fontSize: chip ? sizes.fs.label : fs,
              },
            ]}
          >
            {current ? current.label : placeholder ?? String(value)}
          </Text>
          <LineIcon
            icon={ChevronDownIcon}
            size={16}
            color={t.onSurfaceVariant}
          />
        </Pressable>
      )}
    >
      {close => {
        const row = (o: (typeof options)[number], i: number) => {
          const on = o.value === value;
          return (
            <React.Fragment key={String(o.value)}>
              {o.group !== undefined && o.group !== options[i - 1]?.group && (
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.group,
                    { color: t.primary, fontSize: sizes.fs.caption },
                  ]}
                >
                  {o.group}
                </Text>
              )}
              <Pressable
                accessibilityRole="menuitem"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  close();
                  if (!on) onChange(o.value);
                }}
                style={[
                  styles.option,
                  { minHeight: sizes.button.height },
                  on && { backgroundColor: t.secondaryContainer },
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    {
                      color: on ? t.onSecondaryContainer : t.onSurface,
                      fontSize: fs,
                    },
                  ]}
                >
                  {o.label}
                </Text>
                {on && (
                  <LineIcon
                    icon={CheckIcon}
                    size={18}
                    color={t.onSecondaryContainer}
                  />
                )}
              </Pressable>
            </React.Fragment>
          );
        };
        return long ? (
          <FlashList
            data={options}
            extraData={[value, t]}
            keyExtractor={o => String(o.value)}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item, index }) => row(item, index)}
          />
        ) : (
          options.map(row)
        );
      }}
    </DropMenu>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 8,
  },
  auto: { minWidth: 200, maxWidth: 320 },
  full: { alignSelf: 'stretch' },
  // In a row it can't stretch: it keeps room for its text.
  fullOrBeside: { alignSelf: 'stretch', minWidth: 160 },
  chip: { maxWidth: 260, borderWidth: 0, borderRadius: 999 },
  chipText: { flexShrink: 1, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  text: { flex: 1 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  optionText: { flex: 1 },
  group: {
    paddingTop: 14,
    paddingBottom: 6,
    paddingHorizontal: 14,
    fontWeight: '700',
  },
});
