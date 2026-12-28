// Shared: one shared automation: what it does, whether it works on this car, and what can be done with it.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getShared, rate, type SharedDetail } from '@api/endpoints/community';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { alert, showDialog } from '@components/dialog/dialog';
import { RateStars } from '@components/forms/Stars';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import { useAutomations } from '@features/automations/automationsStore';
import { recipe, recipeText } from '@features/automations/rules/recipe';
import { useNames } from '@features/automations/shared';
import { add, localCopy, remove, reportShared } from './communityStore';
import { openPublish } from './publishDialog';

const say = (key: string) => tr(`community.${key}`);

async function give(id: string, stars: number): Promise<boolean> {
  const r = await rate(id, stars).catch(() => null);
  showToast(
    r?.ok ? say('rating_saved') : r?.error || tr('errors.generic'),
    r?.ok ? 'success' : 'error',
  );
  return !!r?.ok;
}

function Detail({ shared: a }: { shared: SharedDetail }) {
  const t = useWebTokens();
  const schema = useAutomations(s => s.schema);
  const names = useNames();
  const text = { color: t.onSurfaceVariant, fontSize: sizes.fs.body };
  const rules =
    a.rules && schema ? recipeText(recipe(a.rules, schema, names)) : '';
  return (
    <View style={styles.stack}>
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
        {tr('community.by_author', { name: a.authorName || '—' })}
      </Text>
      {!!a.description && <Text style={text}>{a.description}</Text>}
      <Text
        style={[
          styles.box,
          {
            backgroundColor: t.cssWell,
            color: t.onSurface,
            fontSize: sizes.fs.label,
          },
        ]}
      >
        {rules || say('no_preview')}
      </Text>
      <Text
        style={[
          styles.box,
          {
            backgroundColor: a.compatible ? t.successSoft : t.warningSoft,
            color: a.compatible ? t.online : t.warning,
            fontSize: sizes.fs.label,
          },
        ]}
      >
        {a.compatible
          ? say('compatible')
          : tr('community.incompatible', {
              actions: (a.unsupportedActions ?? []).join(', '),
            })}
      </Text>
      <View style={styles.row}>
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
          {say('rate_this')}
        </Text>
        <RateStars average={a.ratingAvg ?? 0} onRate={n => give(a.id, n)} />
      </View>
      <WButton
        secondary
        label={say('report')}
        onPress={() => reportShared(a.id)}
      />
    </View>
  );
}

let turn = 0;
/** One still loading isn't wanted any more. */
export const forgetDetail = () => void turn++;

export async function openDetail(id: string) {
  const mine = ++turn;
  let a: SharedDetail;
  try {
    a = await getShared(id);
  } catch {
    if (mine === turn) showToast(say('load_failed'), 'error');
    return;
  }
  if (mine !== turn) return;
  /** What to update it from; without one the dialog stays. */
  const source = () =>
    localCopy(a, useAutomations.getState().automations ?? {});
  const chosen = await showDialog({
    title: a.name,
    wide: true,
    content: <Detail shared={a} />,
    actions: [
      ...(a.mine
        ? [
            {
              id: 'remove',
              label: say('unpublish'),
              errorLabel: true,
              start: true,
              onPress: () => remove(a.id, a.name),
            },
            {
              id: 'edit',
              label: say('edit'),
              onPress: () => {
                if (source()) return true;
                alert({
                  title: say('edit'),
                  message: say('edit_no_local'),
                  closeLabel: tr('common.ok'),
                });
                return false;
              },
            },
          ]
        : []),
      { id: 'close', label: tr('common.close') },
      { id: 'add', label: say('add'), primary: true },
    ],
  });
  if (chosen === 'add') add(a.id, a.name);
  if (chosen === 'edit') openPublish(source() ?? '', a);
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  box: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    lineHeight: 21,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
});
