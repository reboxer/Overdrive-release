// Browser: the head unit's frame around the car's picture, its state, and the buttons.
import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { usePageColors } from '@theme/colors';
import DevButton from './DevButton';
import {
  endSession,
  pressKey,
  refreshPicture,
  say,
  sendTyped,
  takeScreenshot,
  typeText,
  useDevView,
} from './devView';
import Picture from './Picture';
import { useFullscreen } from './useFullscreen';
import { useRemoteKeys } from './useRemoteKeys';

const css = (style: React.CSSProperties) => style as ViewStyle;

function Hint() {
  const { picture, hint } = useDevView(
    useShallow(s => ({ picture: s.picture, hint: s.hint })),
  );
  if (picture) return null;
  return <Text style={styles.hint}>{hint ?? say('placeholder')}</Text>;
}

function State() {
  const t = usePageColors();
  const s = useDevView(
    useShallow(v => ({
      running: v.phase === 'running',
      connection:
        v.connection ??
        say(
          { stopped: 'stopped', starting: 'start', running: 'connected' }[
            v.phase
          ],
        ),
      rest: `${v.size}\n${v.capture ?? say('capture_idle')}\n${say('activity', {
        name: v.activity,
      })}`,
    })),
  );
  const mono = [styles.mono, { color: t.onSurfaceVariant }];
  return (
    <View style={styles.state}>
      <View style={styles.connection}>
        <View style={[styles.dot, s.running && styles.live]} />
        <Text style={mono}>{s.connection}</Text>
      </View>
      {s.rest.split('\n').map((text, i) => (
        <Text key={i} style={mono}>
          {text}
        </Text>
      ))}
    </View>
  );
}

/** Off screen: a phone brings up its keyboard for it, and what is typed there goes to the car. */
function KeyboardField({
  field,
  disabled,
  onActive,
}: {
  field: React.RefObject<HTMLTextAreaElement | null>;
  disabled: boolean;
  onActive: (active: boolean) => void;
}) {
  const composing = useRef(false);
  const take = (el: HTMLTextAreaElement) => {
    typeText(el.value);
    el.value = '';
  };
  return (
    <textarea
      ref={field}
      aria-label={say('keyboard_input_aria')}
      autoComplete="off"
      autoCapitalize="sentences"
      spellCheck={false}
      disabled={disabled}
      style={hidden}
      onFocus={() => onActive(true)}
      onBlur={() => {
        sendTyped();
        onActive(false);
      }}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={e => {
        composing.current = false;
        take(e.currentTarget);
      }}
      onInput={e => {
        if (!composing.current) take(e.currentTarget);
      }}
    />
  );
}

export default function Viewer() {
  const t = usePageColors();
  const { width } = useWindowDimensions();
  const phone = width <= 620;
  const { running, shooting } = useDevView(
    useShallow(s => ({
      running: s.phase === 'running',
      shooting: s.shooting,
    })),
  );
  const card = useRef<View>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [typing, setTyping] = useState(false);
  const { full, enter, exit } = useFullscreen(
    card as unknown as React.RefObject<HTMLElement | null>,
    running,
  );
  useRemoteKeys(field, full ? exit : null);
  useEffect(() => {
    // So the keys go to the car, not to the button that started it.
    if (running) card.current?.focus();
  }, [running]);

  const off = !running;
  const back = (
    <DevButton
      label={say('back')}
      onPress={() => pressKey('back')}
      disabled={off}
    />
  );
  const rest = (
    <>
      <DevButton
        label={say(typing ? 'keyboard_active' : 'keyboard')}
        onPress={() => field.current?.focus({ preventScroll: true })}
        disabled={off}
      />
      <DevButton
        label={say(shooting ? 'capturing' : 'screenshot')}
        onPress={takeScreenshot}
        disabled={off || shooting}
      />
      <DevButton
        label={say('refresh')}
        onPress={refreshPicture}
        disabled={off}
      />
      <DevButton
        look="danger"
        label={say('end')}
        onPress={() => endSession()}
        disabled={off}
      />
    </>
  );
  return (
    <View
      ref={card}
      tabIndex={-1}
      style={[
        styles.card,
        { backgroundColor: t.tile, borderColor: t.hairline },
        full && styles.cardFull,
      ]}
    >
      <View
        style={[
          styles.bezel,
          BEZEL,
          phone && styles.bezelPhone,
          full && styles.bezelFull,
        ]}
      >
        {!full && (
          <>
            <View style={[styles.lens, LENS, phone && styles.lensPhone]} />
            <View style={[styles.lip, phone && styles.lipPhone]} />
          </>
        )}
        <View
          style={[
            styles.screen,
            { minHeight: phone ? 0 : width <= 980 ? 220 : 280 },
            phone && styles.screenPhone,
            full && styles.screenFull,
          ]}
        >
          <Hint />
          <Picture />
          {full && (
            <View style={[styles.buttons, styles.toolbar]}>
              {back}
              {rest}
              <DevButton label={say('exit_fullscreen')} onPress={exit} />
            </View>
          )}
        </View>
      </View>
      {!full && (
        <View style={[styles.footer, width <= 980 && styles.footerTall]}>
          <State />
          <View style={styles.buttons}>
            {back}
            <DevButton
              label={say('fullscreen')}
              onPress={enter}
              disabled={off}
            />
            {rest}
          </View>
        </View>
      )}
      <KeyboardField field={field} disabled={off} onActive={setTyping} />
    </View>
  );
}

const BEZEL = css({
  backgroundImage:
    'linear-gradient(145deg, #343c3e 0%, #171c1e 30%, #080b0c 70%, #252c2e 100%)',
  boxShadow:
    '0 18px 38px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.12), inset 0 -1px 0 rgba(255,255,255,.04)',
});
const LENS = css({
  backgroundImage:
    'radial-gradient(circle at 40% 35%, #22454b 0, #071012 35%, #010203 72%)',
  boxShadow: '0 0 0 1px rgba(255,255,255,.08)',
});
const hidden: React.CSSProperties = {
  position: 'fixed',
  left: 0,
  bottom: 0,
  width: 1,
  height: 1,
  padding: 0,
  border: 0,
  opacity: 0.01,
  resize: 'none',
  pointerEvents: 'none',
};

const styles = StyleSheet.create({
  card: {
    padding: 14,
    borderWidth: 1,
    borderRadius: 14,
    ...css({ outlineStyle: 'none' }),
  },
  cardFull: {
    ...css({ position: 'fixed', inset: 0, zIndex: 10000 }),
    padding: 0,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: '#050608',
  },
  bezel: {
    paddingTop: 18,
    paddingHorizontal: 19,
    paddingBottom: 22,
    borderWidth: 1,
    borderColor: 'rgba(164,179,183,0.25)',
    borderRadius: 28,
  },
  bezelPhone: {
    paddingTop: 10,
    paddingHorizontal: 10,
    paddingBottom: 14,
    borderRadius: 19,
  },
  bezelFull: {
    ...css({ backgroundImage: 'none', boxShadow: 'none' }),
    flex: 1,
    minHeight: 0,
    paddingTop: 0,
    paddingHorizontal: 0,
    paddingBottom: 0,
    borderWidth: 0,
    borderRadius: 0,
  },
  lens: {
    position: 'absolute',
    top: 7,
    alignSelf: 'center',
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  lensPhone: { top: 3, width: 4, height: 4 },
  lip: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    width: 34,
    height: 2,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.13)',
  },
  lipPhone: { bottom: 5, width: 26 },
  screen: {
    aspectRatio: 16 / 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#050608',
    borderRadius: 11,
    overflow: 'hidden',
    ...css({
      boxShadow:
        '0 0 0 1px rgba(0,0,0,.92), 0 0 0 2px rgba(255,255,255,.035), inset 0 0 18px rgba(0,0,0,.7)',
    }),
  },
  screenPhone: { borderRadius: 8 },
  screenFull: {
    ...css({ aspectRatio: 'auto', boxShadow: 'none' }),
    flex: 1,
    minHeight: 0,
    borderRadius: 0,
  },
  hint: {
    padding: 40,
    color: '#9097a5',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 10,
  },
  footerTall: { flexDirection: 'column', alignItems: 'flex-start' },
  state: {
    flexShrink: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 6,
  },
  connection: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#777' },
  live: {
    backgroundColor: '#22c55e',
    ...css({ boxShadow: '0 0 8px rgba(34,197,94,.7)' }),
  },
  mono: { fontFamily: 'monospace', fontSize: 12, lineHeight: 17 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toolbar: {
    position: 'absolute',
    zIndex: 3,
    ...css({
      top: 'max(10px, env(safe-area-inset-top))',
      right: 'max(10px, env(safe-area-inset-right))',
      maxWidth: 'calc(100vw - 20px)',
      backdropFilter: 'blur(10px)',
    }),
    justifyContent: 'flex-end',
    padding: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(8,11,16,0.78)',
  },
});
