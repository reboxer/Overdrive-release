// Shared: the saved safe places on the Simple page; the map, sizes and switches stay in their advanced card.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import LineIcon from '@components/icons/LineIcon';
import { BigRow } from '@components/rows/BigRows';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { safe, useSafe } from '../survDetection';
import { addHere } from './SafeLocationsCard';
import { TrashIcon } from '@components/icons/lucide';

export default function SafePlaces() {
  const t = usePageColors();
  const { zones, here } = useSafe(
    useShallow(s => ({ zones: s.zones, here: s.here })),
  );
  return (
    <>
      {zones.map(z => (
        <BigRow
          key={z.id}
          sub
          name={z.name}
          value={
            !z.enabled
              ? tr('status.off')
              : z.name === here
              ? tr('safe_loc.you_are_here')
              : ''
          }
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${tr('common.delete')}: ${z.name}`}
            onPress={() => safe.deleteZone(z.id)}
            style={styles.delete}
          >
            <LineIcon icon={TrashIcon} size={22} color={t.bad} />
          </Pressable>
        </BigRow>
      ))}
      {!zones.some(z => z.name === here) && (
        <BigRow
          sub
          action
          name={tr('surveillance.simple_add_place')}
          onPress={addHere}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({ delete: { padding: 10 } });
