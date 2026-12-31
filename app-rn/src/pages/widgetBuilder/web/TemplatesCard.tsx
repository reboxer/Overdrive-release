// Browser: the ready-made widgets to start from.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import AutoGrid from '@components/cards/AutoGrid';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { openTemplate } from './actions';
import { useBuilder } from './builderStore';
import { sizeLabel, templates } from './library';
import { say } from './text';
import WidgetStill from './WidgetStill';
import { LayoutGridIcon } from '@components/icons/lucide';

export default function TemplatesCard() {
  const t = usePageColors();
  const current = useBuilder(s => s.template);
  const list = React.useMemo(templates, []);
  return (
    <WCard icon={LayoutGridIcon} title={say('start_from')}>
      <AutoGrid min={112} gap={8}>
        {list.map(({ id, doc }) => {
          const on = id === current;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              aria-pressed={on}
              onPress={() => openTemplate(id)}
              style={[
                styles.item,
                { backgroundColor: on ? t.secondaryContainer : t.well },
              ]}
            >
              <WidgetStill doc={doc} height={62} />
              <View>
                <Text
                  style={[
                    styles.name,
                    {
                      color: on ? t.onSecondaryContainer : t.onSurface,
                      fontSize: sizes.fs.label,
                    },
                  ]}
                >
                  {id === 'blank' ? say('tpl.blank') : doc.name}
                </Text>
                <Text
                  style={{
                    color: on ? t.onSecondaryContainer : t.onSurfaceVariant,
                    fontSize: sizes.fs.caption,
                  }}
                >
                  {say('tpl_meta', {
                    size: sizeLabel(doc.size),
                    n: doc.layers.length,
                  })}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </AutoGrid>
    </WCard>
  );
}

const styles = StyleSheet.create({
  item: { flexGrow: 1, gap: 6, padding: 6, paddingBottom: 8, borderRadius: 12 },
  name: { fontWeight: '600' },
});
