// Shared: the stream's quality.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { chooseQuality, QUALITIES, useLiveSession } from './liveSession';
import { GLASS } from '@theme/glass';
import Popover from '@components/buttons/Popover';
import { CheckIcon, ChevronDownIcon } from '@components/icons/lucide';

const car = sizes.button.height > 48;
const name = (id: string) => tr(`stream.quality_${id.toLowerCase()}`);

export default function QualityMenu({ small }: { small: boolean }) {
  const t = usePageColors();
  const quality = useLiveSession(s => s.quality);
  // The car hasn't said yet which one it keeps.
  if (!quality) return null;
  return (
    <Popover
      label={tr('recording.video_quality_title')}
      style={small ? styles.small : car ? styles.big : styles.pill}
      trigger={
        <>
          <Text
            numberOfLines={1}
            style={[styles.value, { fontSize: small ? 11 : car ? 14 : 12 }]}
          >
            {name(quality)}
          </Text>
          <LineIcon icon={ChevronDownIcon} size={14} color={GLASS.muted} />
        </>
      }
    >
      {close =>
        QUALITIES.map(id => {
          const on = id === quality;
          const color = on ? t.onSecondaryContainer : t.onSurface;
          return (
            <Pressable
              key={id}
              accessibilityRole="menuitem"
              accessibilityState={{ selected: on }}
              onPress={() => {
                close();
                chooseQuality(id);
              }}
              style={({ pressed }) => [
                styles.option,
                { minHeight: car ? 56 : 44 },
                pressed && { backgroundColor: t.wellStrong },
                on && { backgroundColor: t.secondaryContainer },
              ]}
            >
              {on && <LineIcon icon={CheckIcon} size={16} color={color} />}
              <Text
                style={{
                  color,
                  fontSize: car ? sizes.fs.body : sizes.fs.label,
                  fontWeight: on ? '600' : '500',
                }}
              >
                {name(id)}
              </Text>
            </Pressable>
          );
        })
      }
    </Popover>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 38, paddingStart: 14, paddingEnd: 10 },
  big: { minHeight: 48, paddingStart: 18, paddingEnd: 14 },
  small: { width: 124, minHeight: 34, paddingStart: 10, paddingEnd: 8 },
  value: { flexShrink: 1, fontWeight: '600', color: GLASS.text },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
});
