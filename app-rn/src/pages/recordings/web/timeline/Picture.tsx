// Browser: the timeline's picture: the car's player, what it shows over it, and its controls.
import React, {
  createElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { tr } from '@i18n/useT';
import { downloadMedia } from '@platform/media';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { ICON as KIND } from '../icons';
import { ICON } from './icons';
import { camText } from './momentData';
import { TILES } from './tiles';
import { useView, type Session } from './session';
import { shareClip } from './share';
import SpeedMenu from './SpeedMenu';
import { dayText } from './zone';

const HIDE_AFTER = 3000;
/** A lower picture has no room for the speed menu. */
const MENU_ROOM = 330;
const LIGHT = '#EEF3F0';
const GREEN = '#5DDBB6';

/** An iPhone has only its buttons for the volume. */
const adjustable = (() => {
  const v = document.createElement('video');
  v.volume = 0.5;
  return Math.abs(v.volume - 0.5) < 0.01;
})();

export default function Picture({
  session,
  box,
  width,
  height,
  small,
  round,
  full,
  onFull,
}: {
  session: Session;
  box: React.RefObject<View | null>;
  width: number;
  height: number;
  /** A phone: smaller controls. */
  small: boolean;
  round: number;
  full: boolean;
  onFull: () => void;
}) {
  const v = useView(session, x => x);
  const [menu, setMenu] = useState(false);
  const closeMenu = () => setMenu(false);
  const [controls, setControls] = useState(true);
  const host = useRef<View>(null);
  const bar = useRef<View>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stay = !v.running || menu;

  const poke = useCallback(() => {
    setControls(true);
    clearTimeout(timer.current);
    if (stay) return;
    timer.current = setTimeout(() => {
      const el = bar.current as unknown as HTMLElement | null;
      // A click leaves the focus on a button; only the keyboard's keeps them.
      if (!el?.querySelector(':focus-visible')) setControls(false);
    }, HIDE_AFTER);
  }, [stay]);
  useEffect(() => {
    poke();
    const el = box.current as unknown as HTMLElement;
    const events = ['pointermove', 'pointerdown', 'focusin'];
    events.forEach(e => el.addEventListener(e, poke, { passive: true }));
    return () => {
      clearTimeout(timer.current);
      events.forEach(e => el.removeEventListener(e, poke));
    };
  }, [poke, box]);

  useEffect(() => {
    session.open(host.current as unknown as HTMLElement);
    return () => session.close();
  }, [session]);
  useEffect(() => session.resized(), [session, width, height, full]);

  const size = small ? 40 : 44;
  const button = (
    icon: LineArt,
    label: string,
    onPress: () => void,
    more: { disabled?: boolean; main?: boolean } = {},
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={more.disabled}
      onPress={onPress}
      style={[
        styles.button,
        { width: size, height: size },
        more.main && styles.main,
        more.disabled && styles.off,
      ]}
    >
      <LineIcon icon={icon} size={20} color={LIGHT} strokeWidth={2.2} />
    </Pressable>
  );
  const tiles = v.tiles ? TILES[v.tiles] : [];
  const { rect } = v;
  const spot = v.object
    ? tiles.find(x => x.cam === v.object!.cam) ?? tiles[0]
    : undefined;
  /** Clear of the controls: a bottom right camera has it at its outer side. */
  const outer = !!spot && spot.y + spot.h > 0.99 && spot.x >= 0.5 && spot.w < 1;
  const away = v.load === 'offline';
  const day = v.day ? dayText(v.day, v.today) : null;
  const retry = (
    <Pressable
      accessibilityRole="button"
      onPress={() => session.retry()}
      style={[styles.retry, v.load === 'behind' && styles.retrySmall]}
    >
      <Text style={styles.retryText}>{tr('tlview.retry')}</Text>
    </Pressable>
  );
  const changed = v.speed !== 1 || v.skipQuiet;
  return (
    <View
      ref={box}
      style={[
        styles.box,
        { width, height, borderRadius: round },
        full && styles.full,
      ]}
    >
      <View
        ref={host}
        style={[StyleSheet.absoluteFill, v.stale && styles.stale]}
      />
      {!v.stale && (
        <View
          pointerEvents="none"
          style={[
            styles.tiles,
            { left: rect.x, top: rect.y, width: rect.w, height: rect.h },
            v.scrubbing && styles.dim,
          ]}
        >
          {tiles.map(x => (
            <Text
              key={x.cam}
              style={[
                styles.camera,
                { left: `${x.x * 100}%`, top: `${x.y * 100}%` },
              ]}
            >
              {camText(x.cam)}
            </Text>
          ))}
          {v.object && spot && (
            <View
              style={[
                styles.pill,
                styles.object,
                { bottom: (1 - spot.y - spot.h) * rect.h + 10 },
                outer
                  ? { right: (1 - spot.x - spot.w) * rect.w + 10 }
                  : { left: spot.x * rect.w + 10 },
              ]}
            >
              <LineIcon icon={KIND[v.object.kind]} size={14} color={LIGHT} />
              <Text style={styles.pillText}>{v.object.text}</Text>
            </View>
          )}
        </View>
      )}
      {v.source && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('common.label_value', {
            label: tr('tlview.sourceSwitch'),
            value: v.source,
          })}
          hitSlop={8}
          onPress={() => session.switchSource()}
          style={[styles.pill, styles.source]}
        >
          <LineIcon icon={ICON.swap} size={14} color={LIGHT} />
          <Text style={styles.pillText}>{v.source}</Text>
        </Pressable>
      )}
      {(v.buffering || v.load === 'loading') && (
        <View pointerEvents="none" style={styles.middle}>
          <Spinner instant size="large" color={GREEN} />
        </View>
      )}
      {(away || v.load === 'empty') && (
        <View style={[styles.middle, styles.shade]}>
          <Text style={styles.state}>
            {away
              ? tr('tlview.offline')
              : tr('tlview.emptyDay', { day: day?.near ?? day?.date ?? '' })}
          </Text>
          {away && retry}
        </View>
      )}
      {v.load === 'behind' && (
        <View style={[styles.pill, styles.behind]}>
          <Text style={styles.pillText}>{tr('tlview.offline')}</Text>
          {retry}
        </View>
      )}
      {v.gap && !away && v.load !== 'empty' && (
        <View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={styles.middle}
        >
          <Text style={styles.gap}>{v.gap}</Text>
        </View>
      )}
      {v.banner && (
        <View
          pointerEvents="box-none"
          accessibilityLiveRegion="polite"
          style={styles.top}
        >
          <View style={styles.banner}>
            <Text style={styles.bannerText}>{v.banner.text}</Text>
            {v.banner.download && (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  downloadMedia(
                    v.banner!.download!,
                    v.banner!.download!.split('/').pop()!,
                  )
                }
              >
                <Text style={styles.download}>{tr('tlview.download')}</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
      <View
        pointerEvents="box-none"
        style={[styles.bottom, small && styles.bottomSmall]}
      >
        {v.hint && (
          <Pressable
            accessibilityRole="button"
            onPress={() => session.toHint()}
            style={styles.hint}
          >
            <Text style={styles.hintText}>{`${v.hint.text} ▸`}</Text>
          </Pressable>
        )}
        <View
          ref={bar}
          pointerEvents={controls ? 'auto' : 'none'}
          style={[styles.bar, !controls && styles.hidden]}
        >
          {button(ICON.before, tr('tlview.ariaPrev'), () => session.step(-1), {
            disabled: !v.before,
          })}
          {button(
            v.playing ? ICON.pause : ICON.play,
            tr(v.playing ? 'tlview.ariaPause' : 'tlview.ariaPlay'),
            () => session.togglePlay(),
            { main: true },
          )}
          {button(ICON.after, tr('tlview.ariaNext'), () => session.step(1), {
            disabled: !v.after,
          })}
          {button(
            full ? ICON.small : ICON.full,
            tr(full ? 'tlview.exitFullscreen' : 'tlview.fullscreen'),
            onFull,
          )}
          {button(ICON.share, tr('tlview.share'), () =>
            shareClip(session.clip),
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('tlview.ariaSpeed', {
              speed: `${v.speed}×`,
            })}
            accessibilityState={{ expanded: menu }}
            onPress={() => setMenu(m => !m)}
            style={[
              styles.speed,
              { height: size, minWidth: size },
              changed && styles.speedOn,
            ]}
          >
            <Text style={[styles.speedText, changed && { color: GREEN }]}>
              {v.skipQuiet ? tr('tlview.speedAuto') : `${v.speed}×`}
            </Text>
          </Pressable>
          {adjustable &&
            (full || width >= 360) &&
            createElement('input', {
              type: 'range',
              min: 0,
              max: 100,
              value: v.muted ? 0 : Math.round(v.volume * 100),
              title: tr('tlview.volumeTitle'),
              'aria-label': tr('tlview.volumeTitle'),
              onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                session.setVolume(Number(e.target.value) / 100),
              style: {
                width: small ? 56 : 110,
                height: size,
                margin: '0 10px 0 4px',
                accentColor: GREEN,
                cursor: 'pointer',
              },
            })}
        </View>
      </View>
      {menu && (
        <SpeedMenu
          session={session}
          sheet={!full && (small || height < MENU_ROOM)}
          right={12}
          onClose={closeMenu}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', backgroundColor: '#000000' },
  full: {
    position: 'fixed' as 'absolute',
    left: 0,
    top: 0,
    width: '100%',
    height: '100%',
    borderRadius: 0,
    zIndex: 1000,
  },
  stale: { opacity: 0.28 },
  tiles: { position: 'absolute' },
  dim: { opacity: 0.45 },
  camera: {
    position: 'absolute',
    marginTop: 8,
    marginLeft: 10,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: 'rgba(255, 255, 255, 0.82)',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  pill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(12, 16, 15, 0.7)',
  },
  pillText: { fontSize: 12, fontWeight: '600', color: LIGHT },
  object: {},
  source: { top: 10, end: 10, height: 32, zIndex: 2 },
  middle: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  shade: { backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  state: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    color: LIGHT,
  },
  behind: { top: 10, start: 10, height: 40, paddingEnd: 4 },
  retry: {
    height: 44,
    justifyContent: 'center',
    marginTop: 14,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: GREEN,
  },
  retrySmall: { height: 32, marginTop: 0, paddingHorizontal: 14 },
  retryText: { fontSize: 14, fontWeight: '600', color: '#003828' },
  gap: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 22,
    overflow: 'hidden',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    color: LIGHT,
    backgroundColor: 'rgba(12, 16, 15, 0.78)',
  },
  top: { position: 'absolute', start: 12, end: 12, top: 10, zIndex: 4 },
  banner: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(12, 16, 15, 0.82)',
  },
  bannerText: { flexShrink: 1, fontSize: 13, color: LIGHT },
  download: { fontSize: 13, fontWeight: '600', color: GREEN },
  bottom: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 14,
    alignItems: 'center',
    gap: 10,
    zIndex: 3,
  },
  bottomSmall: { bottom: 8 },
  hint: {
    height: 40,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(12, 16, 15, 0.72)',
  },
  hintText: { fontSize: 13.5, fontWeight: '600', color: LIGHT },
  bar: {
    // Controls of time run the same way in every language.
    ...({ direction: 'ltr' } as object),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: 4,
    borderRadius: 26,
    backgroundColor: 'rgba(12, 16, 15, 0.6)',
  },
  hidden: { opacity: 0 },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  main: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  off: { opacity: 0.35 },
  speed: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 22,
  },
  speedOn: { backgroundColor: 'rgba(93, 219, 182, 0.16)' },
  speedText: { fontSize: 12.5, fontWeight: '700', color: LIGHT },
});
