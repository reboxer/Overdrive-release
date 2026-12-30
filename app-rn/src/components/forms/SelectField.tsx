// Shared: a drop-down (.select-control): shows the chosen label; a tap opens the options under it.
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { sizes } from '@theme/sizes';
import DropMenu from '@components/buttons/DropMenu';
import InsideLabel from './InsideLabel';
import SearchedOptions from './SearchedOptions';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { CheckIcon, ChevronDownIcon } from '@components/icons/lucide';

const WEB = Platform.OS === 'web';

/**
 * From here on (countries) only the rows in view are drawn. Not in the browser: it has no need to, and the menu grows as
 * it opens, so the list would measure it too narrow.
 */
const LONG = 30;
const SEARCHED = 12;

export interface SelectFieldProps<V extends string | number> {
  /** group: a heading above the first option that has it. */
  options: { value: V; label: string; group?: string; disabled?: boolean }[];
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
  /** Lower, with small text (.ra-field). */
  small?: boolean;
  /** Its label inside the box (.md-field). */
  inside?: boolean;
  /** Shown until something is chosen. */
  placeholder?: string;
  /** Outlined in red. */
  invalid?: boolean;
  /** A long list can be searched. */
  search?: boolean;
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
  small = false,
  inside = false,
  placeholder,
  invalid = false,
  search = false,
}: SelectFieldProps<V>) {
  type Option = (typeof options)[number];
  const t = usePageColors();
  const compact = useCompact();
  const chosen = options.findIndex(o => o.value === value);
  const current = options[chosen];
  const fs = small ? 14 : inside ? sizes.fs.body : sizes.select.font;
  // As wide as its longest choice, as a browser makes it.
  const longest = options.reduce(
    (a, o) => (o.label.length > a.length ? o.label : a),
    placeholder ?? '',
  );
  const long = !WEB && options.length > LONG;
  const searched = search && options.length > SEARCHED;
  return (
    <DropMenu
      width={width ? 112 : 240}
      ownScroll={long || searched}
      startAt={chosen * sizes.button.height}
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
              minHeight: small ? 44 : sizes.select.height,
              backgroundColor: t.well,
              borderColor: invalid ? t.bad : t.outlineVariant,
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
            inside && [
              styles.inside,
              {
                height: sizes.field.height,
                paddingTop: sizes.field.textTop - 6,
              },
            ],
            disabled && styles.disabled,
          ]}
        >
          {inside && !!label && <InsideLabel up text={label} />}
          {chip && <LineIcon icon={chip.icon} size={18} color={t.primary} />}
          <View style={!chip && styles.words}>
            <Text
              numberOfLines={1}
              style={[
                chip ? styles.chipText : styles.text,
                {
                  color: current || !placeholder ? t.onSurface : t.outline,
                  fontSize: chip && chip.height < 50 ? sizes.fs.label : fs,
                },
              ]}
            >
              {current ? current.label : placeholder ?? String(value)}
            </Text>
            {!chip && !width && !stretch && (
              <Text
                aria-hidden
                numberOfLines={1}
                style={[styles.text, styles.measure, { fontSize: fs }]}
              >
                {longest}
              </Text>
            )}
          </View>
          <View style={inside && { marginTop: 6 - sizes.field.textTop }}>
            <LineIcon
              icon={ChevronDownIcon}
              size={16}
              color={t.onSurfaceVariant}
            />
          </View>
        </Pressable>
      )}
    >
      {close => {
        const row = (o: Option, i: number, list: Option[]) => {
          const on = o.value === value;
          return (
            <React.Fragment key={String(o.value)}>
              {o.group !== undefined && o.group !== list[i - 1]?.group && (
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
                accessibilityState={{ selected: on, disabled: o.disabled }}
                disabled={o.disabled}
                // In the browser it opens at the chosen one, and arrow keys go to the rest.
                tabIndex={WEB && current && !on ? -1 : 0}
                onPress={() => {
                  close();
                  if (!on) onChange(o.value);
                }}
                style={[
                  styles.option,
                  { minHeight: sizes.button.height },
                  on && { backgroundColor: t.secondaryContainer },
                  o.disabled && styles.disabled,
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
        const rows = (list: Option[]) =>
          long ? (
            <FlashList
              // A search starts at its first match.
              key={list === options ? 'all' : 'found'}
              data={list}
              initialScrollIndex={
                list === options ? Math.max(0, chosen - 2) : undefined
              }
              extraData={[value, t]}
              keyExtractor={o => String(o.value)}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item, index }) => row(item, index, list)}
            />
          ) : (
            list.map(row)
          );
        return searched ? (
          <SearchedOptions
            options={options}
            ownScroll={long}
            startAt={chosen * sizes.button.height}
            onFirst={o => {
              close();
              onChange(o.value);
            }}
          >
            {rows}
          </SearchedOptions>
        ) : (
          rows(options)
        );
      }}
    </DropMenu>
  );
}

const styles = StyleSheet.create({
  inside: { paddingHorizontal: 15 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 14,
  },
  auto: { minWidth: 120, maxWidth: 320 },
  full: { alignSelf: 'stretch' },
  // In a row it can't stretch: it keeps room for its text.
  fullOrBeside: { alignSelf: 'stretch', minWidth: 160 },
  chip: { maxWidth: 260, borderWidth: 0, borderRadius: 999 },
  chipText: { flexShrink: 1, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  text: { fontWeight: '500' },
  words: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  measure: { height: 0, overflow: 'hidden' },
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
