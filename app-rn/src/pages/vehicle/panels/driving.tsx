// Shared: the dock's lights and driver aids.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useShallow } from 'zustand/react/shallow';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { sizes } from '@theme/sizes';
import SliderTrack from '@components/forms/SliderTrack';
import { usePageColors } from '@theme/colors';
import { askColor } from '../ColorDialog';
import { pickAmbient, pickAmbientRgb, switchAid } from '../stores/commands';
import { Tile, Tiles } from '../parts';
import { useVehicle } from '../stores/vehicleStore';
import { say } from './words';
import { DrlIcon, SpeedWarningIcon } from '@components/icons/lineIcons';
import { BabyIcon, LampCeilingIcon } from '@components/icons/lucide';

const RAINBOW = ['#F00', '#FF0', '#0F0', '#0FF', '#00F', '#F0F', '#F00'];

export function Lights() {
  const t = usePageColors();
  const v = useVehicle(
    useShallow(s => ({
      ambientOptions: s.ambientOptions,
      ambient: s.ambient,
      drl: s.drl,
      cabin: s.cabin,
    })),
  );
  const { ambientOptions: options, ambient } = v;
  const off = !options.length;
  const simple = useUiMode(isSimple);
  return (
    <>
      <Tiles>
        <Tile
          icon={DrlIcon}
          label={say('btn_drl')}
          title={say('btn_drl_title')}
          on={v.drl}
          onPress={() => switchAid('drl')}
        />
        <Tile
          icon={LampCeilingIcon}
          label={say('btn_cabin_light')}
          title={say('btn_cabin_light_title')}
          on={v.cabin}
          onPress={() => switchAid('cabin')}
        />
      </Tiles>
      {!simple && (
        <View style={[styles.ambient, { backgroundColor: t.well }]}>
          <View style={styles.between}>
            <Text style={[styles.strong, { color: t.onSurface }]}>
              {say('ambient_lights')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={say('ambient_any_colour')}
              disabled={off}
              hitSlop={12}
              onPress={async () => {
                const rgb = await askColor(
                  say('ambient_any_colour'),
                  options[ambient - 1] ?? '#FFFFFF',
                );
                if (rgb) pickAmbientRgb(rgb.toLowerCase());
              }}
              style={[styles.rainbow, off && styles.off]}
            >
              <Svg width={44} height={24}>
                <Defs>
                  <LinearGradient id="any" x1="0" y1="0" x2="1" y2="0">
                    {RAINBOW.map((c, i) => (
                      <Stop key={i} offset={i / 6} stopColor={c} />
                    ))}
                  </LinearGradient>
                </Defs>
                <Rect width={44} height={24} fill="url(#any)" />
              </Svg>
            </Pressable>
          </View>
          <SliderTrack
            label={say('ambient_colour_slider')}
            min={1}
            max={options.length || 31}
            value={ambient}
            disabled={off}
            ramp={off ? undefined : options}
            onChange={pickAmbient}
          />
        </View>
      )}
    </>
  );
}

export function Adas() {
  const { slw, slwUnknown, cpd } = useVehicle(
    useShallow(s => ({
      slw: s.slw,
      slwUnknown: s.slwUnknown,
      cpd: s.cpd,
    })),
  );
  return (
    <Tiles>
      <Tile
        icon={SpeedWarningIcon}
        label={say('btn_slw')}
        title={say('btn_slw_title')}
        on={slw}
        unread={slwUnknown}
        onPress={() => switchAid('slw')}
      />
      <Tile
        icon={BabyIcon}
        label={say('btn_cpd')}
        title={say('btn_cpd_title')}
        on={cpd}
        onPress={() => switchAid('cpd')}
      />
    </Tiles>
  );
}

const styles = StyleSheet.create({
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  strong: { fontWeight: '600', fontSize: sizes.fs.label },
  ambient: {
    marginTop: 8,
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  rainbow: { borderRadius: 12, overflow: 'hidden' },
  off: { opacity: 0.45 },
});
