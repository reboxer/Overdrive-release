// Car: how a layout divides the cluster. Panes keep their place in right-to-left languages.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Pane } from '@api/endpoints/projection';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { PLACED } from '@theme/sides';

const EDGE = 8;
const ASPECT = 8 / 3;

export default function LayoutPreview({
  panes,
  labels,
  selected,
  onSelect,
}: {
  panes: Pane[];
  labels: string[];
  selected?: number;
  onSelect?: (index: number) => void;
}) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const w = width - 2 * EDGE;
  const h = Math.max(96, Math.round(width / ASPECT)) - 2 * EDGE;
  return (
    <View
      accessibilityLabel={tr('projection.cluster_layouts_preview_description', {
        panes: labels.join(' · '),
      })}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={[PLACED, { height: h + 2 * EDGE }]}
    >
      {width > 0 && (
        <View
          style={[
            styles.panel,
            {
              left: EDGE,
              top: EDGE,
              width: w,
              height: h,
              backgroundColor: t.surfaceContainerHighest,
            },
          ]}
        >
          {panes.map((p, i) => (
            <Pressable
              key={p.id}
              disabled={!onSelect}
              onPress={() => onSelect?.(i)}
              style={[
                styles.pane,
                {
                  left: (w * p.x) / 10000 + 2,
                  top: (h * p.y) / 10000 + 2,
                  width: (w * p.width) / 10000 - 4,
                  height: (h * p.height) / 10000 - 4,
                  backgroundColor: t.secondaryContainer,
                  borderColor: i === selected ? t.primary : t.outlineVariant,
                  borderWidth: i === selected ? 3 : 1,
                },
              ]}
            >
              <Text
                numberOfLines={2}
                style={[styles.label, { color: t.onSecondaryContainer }]}
              >
                {labels[i]}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', borderRadius: 8 },
  pane: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  label: { fontSize: 14, textAlign: 'center' },
});
