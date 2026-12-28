// Shared: the camera layout tiles (.rec-layouts): a small layout diagram over the name, radio at the top end.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { Radio } from '@components/forms/ModeCards';
import { useWebTokens } from '@theme/webTokens';
import { tr } from '@i18n/useT';

type Layout = 'standard' | 'dashcam';

function Diagram({ kind, on }: { kind: Layout; on: boolean }) {
  const t = useWebTokens();
  const cell = [
    styles.cell,
    { backgroundColor: on ? t.primary : t.outline, opacity: on ? 0.85 : 0.45 },
  ];
  return (
    <View style={[styles.diagram, { backgroundColor: t.cssWell2 }]}>
      {kind === 'standard' ? (
        <>
          <View style={styles.line}>
            <View style={cell} />
            <View style={cell} />
          </View>
          <View style={styles.line}>
            <View style={cell} />
            <View style={cell} />
          </View>
        </>
      ) : (
        <>
          <View style={[styles.line, styles.tall]}>
            <View style={cell} />
          </View>
          <View style={styles.line}>
            <View style={cell} />
            <View style={cell} />
            <View style={cell} />
          </View>
        </>
      )}
    </View>
  );
}

export default function LayoutTiles({
  value,
  onChange,
  disabled,
}: {
  value: Layout;
  onChange: (v: Layout) => void;
  disabled?: boolean;
}) {
  const t = useWebTokens();
  const pad = sizes.button.height > 48 ? 18 : 14;
  const options: { value: Layout; label: string }[] = [
    { value: 'standard', label: tr('recording.layout_standard') },
    { value: 'dashcam', label: tr('recording.layout_dashcam') },
  ];
  return (
    <View style={styles.grid}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => onChange(o.value)}
            style={styles.cellWrap}
          >
            <View
              style={[
                styles.tile,
                { padding: pad },
                on
                  ? { backgroundColor: t.primarySoft, borderColor: t.primary }
                  : { backgroundColor: t.cssWell, borderColor: 'transparent' },
              ]}
            >
              <Diagram kind={o.value} on={on} />
              <Text
                style={[
                  styles.name,
                  { color: t.onSurface, fontSize: sizes.fs.body },
                ]}
              >
                {o.label}
              </Text>
              <View style={[styles.radio, { top: pad, end: pad }]}>
                <Radio on={on} color={t.primary} ring={t.outline} />
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', margin: -6 },
  cellWrap: { width: '50%', padding: 6 },
  tile: { flex: 1, borderWidth: 1, borderRadius: 12 },
  diagram: {
    width: 88,
    height: 54,
    marginBottom: 12,
    padding: 4,
    gap: 3,
    borderRadius: 10,
  },
  line: { flex: 1, flexDirection: 'row', gap: 3 },
  tall: { flex: 1.5 },
  cell: { flex: 1, borderRadius: 4 },
  name: { fontWeight: '600', lineHeight: 21 },
  radio: { position: 'absolute' },
});
