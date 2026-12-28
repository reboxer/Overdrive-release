// Shared: Seat Positions: what the seat is set to now, and the saved seat, mirror and light positions.
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { applyPosition, type SeatPosition } from '@api/endpoints/positions';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import SignInCard from '@auth/SignInCard';
import CurrentPositionCard, { type ApplyStep } from './CurrentPositionCard';
import { ICON } from './icons';
import PositionRow, { type RowAction } from './PositionRow';
import {
  askAutomate,
  askColour,
  askDelete,
  askOverwrite,
  askRename,
  askSaveNew,
  askUnconfirmed,
  clearAlias,
  showUses,
} from './seatActions';
import { canApply, canAutomate, hasAxes, usesOf } from './seatModel';
import { useSeatPositions } from './useSeatPositions';
import Skeleton from '@components/feedback/Skeleton';

export default function SeatPositionsScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const t = useWebTokens();
  const navigation = useNavigation();
  const data = useSeatPositions();
  const { positions, automations, gate, load } = data;
  const [applied, setApplied] = useState<string | null>(null);
  const [step, setStep] = useState<ApplyStep>(null);
  const busy = useRef(false);

  /** The car's slots are a different seat for each of its accounts. */
  const groups = useMemo(() => {
    const byProfile = new Map<string, SeatPosition[]>();
    for (const p of positions) {
      if (p.source !== 'captured') continue;
      const key = p.profile ?? 'default';
      byProfile.set(key, [...(byProfile.get(key) ?? []), p]);
    }
    return [...byProfile];
  }, [positions]);
  const uses = useMemo(
    () => new Map(positions.map(p => [p.id, usesOf(p.id, automations)])),
    [positions, automations],
  );

  const apply = async (p: SeatPosition) => {
    if (busy.current || !canApply(p, gate)) return;
    busy.current = true;
    try {
      const moves = hasAxes(p);
      const ask = moves && !data.modelConfirmed && !data.modelAcknowledged;
      if (ask && !(await askUnconfirmed())) return;
      if (moves) setStep('running');
      const error = await applyPosition(p.id, ask);
      if (moves) {
        setStep('done');
        setTimeout(() => setStep(null), 900);
      }
      if (error !== null) {
        showToast(error || tr('seatpos.apply_failed'), 'error');
        // It may have noted that the model was accepted.
        if (ask) load();
        return;
      }
      setApplied(p.id);
      showToast(tr('seatpos.applied_toast', { 0: p.name }), 'success');
      load();
    } finally {
      busy.current = false;
    }
  };

  const toAutomations = () => navigation.navigate('automations' as never);
  const onAction = async (action: RowAction, p: SeatPosition) => {
    const used = uses.get(p.id) ?? [];
    switch (action) {
      case 'apply':
        return apply(p);
      case 'uses':
        if (await showUses(used)) toAutomations();
        return;
      case 'automate':
        if (await askAutomate(p)) toAutomations();
        return;
      case 'saveHere':
        if (await askOverwrite(p, !!data.ambient, used)) load();
        return;
      case 'rename':
      case 'alias':
        if (await askRename(p)) load();
        return;
      case 'clearAlias':
        if (await clearAlias(p)) load();
        return;
      case 'colour':
        if (await askColour(p, data.palette, data.colourMax)) load();
        return;
      case 'delete':
        if (await askDelete(p, used)) {
          setApplied(a => (a === p.id ? null : a));
          load();
        }
    }
  };

  const groupTitle = (text: string) => (
    <Text
      accessibilityRole="header"
      style={[
        styles.groupTitle,
        { color: t.onSurface, fontSize: sizes.fs.label },
      ]}
    >
      {text}
    </Text>
  );
  const row = (p: SeatPosition) => (
    <PositionRow
      key={p.id}
      position={p}
      palette={data.palette}
      uses={uses.get(p.id)?.length ?? 0}
      applied={applied === p.id}
      canApply={canApply(p, gate) && step !== 'running'}
      canSave={gate.acc}
      canAutomate={canAutomate(p, gate)}
      onAction={onAction}
    />
  );
  const mine = positions.filter(p => p.source === 'user');
  const notice = [styles.notice, { backgroundColor: t.tile }];

  const list = () => {
    if (data.status === 'loading')
      return (
        <Skeleton style={[styles.skeleton, { backgroundColor: t.tile }]} />
      );
    if (data.status === 'error')
      return (
        <View style={notice}>
          <Text style={{ color: t.onSurface, fontSize: sizes.fs.body }}>
            {tr('errors.load_failed')}
          </Text>
          <WButton secondary label={tr('common.retry')} onPress={load} />
        </View>
      );
    return (
      <>
        <View style={styles.group}>
          {groupTitle(tr('seatpos.my_positions'))}
          {mine.length ? (
            mine.map(row)
          ) : (
            <View style={notice}>
              <View style={[styles.tile, { backgroundColor: t.cssWell }]}>
                <LineIcon
                  icon={ICON.seat}
                  size={28}
                  color={t.onSurfaceVariant}
                />
              </View>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: t.onSurface, fontSize: sizes.fs.body },
                ]}
              >
                {tr('seatpos.empty_title')}
              </Text>
              <Text
                style={[
                  styles.hint,
                  { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
                ]}
              >
                {tr('seatpos.empty')}
              </Text>
            </View>
          )}
        </View>
        {groups.map(([profile, rows]) => (
          <View key={profile} style={styles.group}>
            {groupTitle(
              `${tr('seatpos.car_profile')} · ${
                profile === 'default'
                  ? tr('seatpos.car_profile_default')
                  : profile
              }`,
            )}
            {rows.map(row)}
          </View>
        ))}
      </>
    );
  };

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: t.body }]}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      {header}
      <View style={[styles.body, { paddingHorizontal: sizes.pagePadH }]}>
        {data.status === 'signin' ? (
          <SignInCard onSignedIn={load} />
        ) : (
          <>
            <CurrentPositionCard
              data={data}
              step={step}
              onSave={async () => {
                if (await askSaveNew(!!data.ambient)) load();
              }}
            />
            {list()}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  body: { paddingTop: sizes.card.marginTop, gap: 20 },
  group: { gap: 8 },
  groupTitle: { marginStart: 2, fontWeight: '600' },
  skeleton: { height: 160, borderRadius: 16, opacity: 0.6 },
  notice: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 32,
    paddingHorizontal: 20,
    borderRadius: 16,
  },
  tile: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  emptyTitle: { fontWeight: '600' },
  hint: { maxWidth: 360, textAlign: 'center', lineHeight: 20 },
});
