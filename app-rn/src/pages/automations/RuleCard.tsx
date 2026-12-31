// Shared: the card of an automation or an action group: what it does, in short, and its buttons.
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { useTimer } from '@hooks/useTimer';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { RoundIcon } from './editor/parts';
import { icon, useTints } from '@features/automations/rules/looks';
import type { Line, Piece } from '@features/automations/rules/recipe';
import { Path, Svg } from 'react-native-svg';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Loop from '@components/motion/Loop';
import {
  glow,
  ms,
  RUN_DONE,
  RUN_FAILED,
  RUN_SWEEP,
  runStep,
} from '@components/motion/motion';
import { useTile } from '@theme/surface';
import {
  CopyIcon,
  PenLineIcon,
  PlayIcon,
  TrashIcon,
  UploadIcon,
  XIcon,
} from '@components/icons/lucide';

type RunState = 'idle' | 'running' | 'done' | 'failed';

const MovingPath = Animated.createAnimatedComponent(Path);
const TICK_LENGTH = 24;

/** A tick that draws itself. */
function DrawnTick({ color }: { color: string }) {
  const left = useSharedValue(TICK_LENGTH);
  useEffect(() => {
    left.value = withDelay(ms(50), withTiming(0, { duration: ms(350) }));
  }, [left]);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: left.value }));
  const size = sizes.button.height > 48 ? 22 : 18;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <MovingPath
        d="M20 6 9 17l-5-5"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={TICK_LENGTH}
        animatedProps={drawn}
      />
    </Svg>
  );
}

/** Shows for a moment how the run went. */
function RunButton({
  state,
  setState,
  run,
}: {
  state: RunState;
  setState: (state: RunState) => void;
  run: () => Promise<boolean>;
}) {
  const t = usePageColors();
  const timer = useTimer();
  const press = async () => {
    timer.stop();
    setState('running');
    const ok = await run();
    setState(ok ? 'done' : 'failed');
    timer.start(() => setState('idle'), 1800);
  };
  const colors: Partial<Record<RunState, [string, string]>> = {
    running: [t.primary, t.primarySoft],
    done: [t.onPrimary, t.primary],
    failed: [t.bad, t.badSoft],
  };
  return (
    <Animated.View
      key={state}
      style={
        state === 'done'
          ? RUN_DONE
          : state === 'failed'
          ? RUN_FAILED
          : undefined
      }
    >
      <RoundIcon
        svg={state === 'failed' ? XIcon : PlayIcon}
        label={tr('automation.trigger')}
        disabled={state === 'running'}
        colors={colors[state]}
        onPress={press}
      >
        {state === 'running' ? (
          <Spinner instant />
        ) : state === 'done' ? (
          <DrawnTick color={t.onPrimary} />
        ) : undefined}
      </RoundIcon>
    </Animated.View>
  );
}

/** at: its place among the card's steps while they light up after a run. */
function PieceView({ piece, at }: { piece: Piece; at?: number }) {
  const t = usePageColors();
  const [tint, soft] = useTints()(piece.hue);
  const small = { color: t.onSurface, fontSize: sizes.fs.caption };
  if (piece.kind === 'join')
    return (
      <Text style={[styles.word, small, { color: t.onSurfaceVariant }]}>
        {piece.text}
      </Text>
    );
  const section = piece.kind === 'section';
  return (
    <Animated.View
      style={[
        styles.piece,
        at !== undefined && runStep(tint, at),
        section
          ? [styles.section, { borderColor: tint }]
          : [styles.step, { backgroundColor: soft }],
      ]}
    >
      <LineIcon icon={icon(piece.icon)} size={16} color={tint} />
      <Text
        style={
          section
            ? [styles.word, styles.shrink, small]
            : [styles.shrink, { color: t.onSurface, fontSize: sizes.fs.label }]
        }
      >
        {piece.text}
      </Text>
    </Animated.View>
  );
}

export default function RuleCard({
  name,
  info,
  lines,
  dim = false,
  run,
  onPublish,
  onCopy,
  copyLabel,
  onEdit,
  editLabel,
  onDelete,
  children,
}: {
  name?: string;
  info?: string;
  lines: Line[];
  dim?: boolean;
  run: () => Promise<boolean>;
  onPublish?: () => void;
  onCopy: () => void;
  copyLabel: string;
  onEdit: () => void;
  editLabel: string;
  onDelete: () => void;
  /** Under the rest. */
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  const tile = useTile();
  const compact = useCompact();
  const [ran, setRan] = useState<RunState>('idle');
  const steps = lines.flatMap(l => l.pieces).filter(p => p.kind !== 'join');
  return (
    <Animated.View
      style={[
        styles.card,
        tile,
        dim && styles.dim,
        ran === 'done' && glow(t.primarySoft),
        ran === 'failed' && glow(t.badSoft),
      ]}
    >
      {ran === 'running' && (
        <View style={styles.track}>
          <Loop
            motion={RUN_SWEEP}
            style={[styles.light, { backgroundColor: t.primary }]}
          />
        </View>
      )}
      <View style={[styles.header, compact && styles.stacked]}>
        <View style={compact ? styles.stretch : styles.flex}>
          {!!name && (
            <Text
              style={[
                styles.name,
                { color: t.onSurface, fontSize: sizes.fs.title },
              ]}
            >
              {name}
            </Text>
          )}
          {!!info && (
            <Text
              style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}
            >
              {info}
            </Text>
          )}
          {lines.map(l => (
            <View key={l.id} style={styles.line}>
              {l.pieces.map((p, i) => (
                <PieceView
                  key={i}
                  piece={p}
                  at={ran === 'done' ? steps.indexOf(p) : undefined}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={styles.buttons}>
          {onPublish && (
            <RoundIcon
              svg={UploadIcon}
              label={tr('community.publish')}
              colors={[t.primary, t.primarySoft]}
              onPress={onPublish}
            />
          )}
          <RunButton state={ran} setState={setRan} run={run} />
          <RoundIcon svg={CopyIcon} label={copyLabel} onPress={onCopy} />
          <RoundIcon svg={PenLineIcon} label={editLabel} onPress={onEdit} />
          <RoundIcon
            danger
            svg={TrashIcon}
            label={tr('common.delete')}
            onPress={onDelete}
          />
        </View>
      </View>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stretch: { alignSelf: 'stretch' },
  shrink: { flexShrink: 1 },
  card: {
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  track: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    overflow: 'hidden',
  },
  light: { position: 'absolute', width: '40%', height: 3, borderRadius: 3 },
  dim: { opacity: 0.6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  name: { fontWeight: '600' },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  piece: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingStart: 6,
    paddingEnd: 10,
  },
  section: { paddingVertical: 3, borderWidth: 1, borderRadius: 999 },
  step: { paddingVertical: 4, borderRadius: 8 },
  word: {
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
