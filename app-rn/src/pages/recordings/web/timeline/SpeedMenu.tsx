// Browser: the timeline's speed menu: over the picture, or a sheet from below where the picture is small.
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Portal } from 'react-native-paper';
import { tr } from '@i18n/useT';
import Toggle from '@components/forms/Toggle';
import { useWebTokens } from '@theme/webTokens';
import { SPEEDS, useView, type Session } from './session';

/** Over the picture it is dark in either theme. */
const DARK = {
  card: 'rgba(22, 28, 26, 0.97)',
  text: '#DEE4E0',
  soft: '#899692',
  line: 'rgba(255, 255, 255, 0.07)',
  well: 'rgba(255, 255, 255, 0.06)',
  on: '#5DDBB6',
  onText: '#003828',
};

export default function SpeedMenu({
  session,
  sheet,
  right,
  onClose,
}: {
  session: Session;
  sheet: boolean;
  /** From the picture's right edge. */
  right: number;
  onClose: () => void;
}) {
  const t = useWebTokens();
  const box = useRef<View>(null);
  // Any press outside closes it; its own button does that itself.
  useEffect(() => {
    const press = (e: Event) => {
      const at = e.target as Element;
      const el = box.current as unknown as HTMLElement | null;
      if (!el?.contains(at) && !at.closest('[aria-expanded="true"]')) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('keydown', key, true);
    };
  }, [onClose]);
  const speed = useView(session, v => v.speed);
  const skip = useView(session, v => v.skipQuiet);
  const next = useView(session, v => v.continueNext);
  const dash = useView(session, v => v.dashcam);
  const c = sheet
    ? {
        card: t.tile,
        text: t.onSurface,
        soft: t.onSurfaceVariant,
        line: t.cardBorder,
        well: t.cssWell,
        on: t.primary,
        onText: t.onPrimary,
      }
    : DARK;
  const choice = (key: string, on: boolean, change: (on: boolean) => void) => (
    <View style={[styles.choice, { borderTopColor: c.line }]}>
      <View style={styles.words}>
        <Text style={[styles.name, { color: c.text }]}>
          {tr(`tlview.${key}`)}
        </Text>
        <Text style={[styles.note, { color: c.soft }]}>
          {tr(`tlview.${key}Desc`)}
        </Text>
      </View>
      <Toggle value={on} onChange={change} label={tr(`tlview.${key}`)} />
    </View>
  );
  const card = (
    <View
      ref={box}
      role="dialog"
      accessibilityLabel={tr('tlview.speedTitle')}
      style={[
        styles.card,
        { backgroundColor: c.card, borderColor: c.line },
        sheet ? styles.sheet : [styles.over, { right }],
      ]}
    >
      <Text style={[styles.title, { color: c.soft }]}>
        {tr('tlview.speedTitle')}
      </Text>
      <View accessibilityRole="radiogroup" style={styles.speeds}>
        {SPEEDS.map(x => (
          <Pressable
            key={x}
            accessibilityRole="radio"
            aria-checked={x === speed}
            onPress={() => session.setSpeed(x)}
            style={[
              styles.speed,
              { backgroundColor: x === speed ? c.on : c.well },
            ]}
          >
            <Text
              style={[
                styles.speedText,
                { color: x === speed ? c.onText : c.text },
              ]}
            >
              {`${x}×`}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.note, styles.sound, { color: c.soft }]}>
        {tr('tlview.speedNote')}
      </Text>
      {choice('skipQuiet', skip, on => session.setSkipQuiet(on))}
      {choice('continueNext', next, on => session.setContinueNext(on))}
      {choice('dashView', dash, on => session.setDashcam(on))}
    </View>
  );
  if (sheet)
    return (
      <Portal>
        <Pressable
          accessibilityLabel={tr('common.close')}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, styles.shade]}
        />
        {card}
      </Portal>
    );
  return card;
}

const styles = StyleSheet.create({
  card: { padding: 14, borderWidth: 1, zIndex: 6 },
  over: {
    position: 'absolute',
    bottom: 70,
    width: 300,
    maxWidth: '94%',
    maxHeight: '80%',
    ...({ overflowX: 'hidden', overflowY: 'auto' } as object),
    ...({ scrollbarWidth: 'thin', colorScheme: 'dark' } as object),
    borderRadius: 18,
  },
  sheet: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingBottom: 24,
    borderTopStartRadius: 26,
    borderTopEndRadius: 26,
  },
  shade: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  title: {
    marginBottom: 10,
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  speeds: { flexDirection: 'row', gap: 6 },
  speed: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedText: { fontSize: 15.5, fontWeight: '600' },
  sound: { marginVertical: 8 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  words: { flex: 1 },
  name: { fontSize: 14, fontWeight: '500' },
  note: { marginTop: 2, fontSize: 11.5 },
});
