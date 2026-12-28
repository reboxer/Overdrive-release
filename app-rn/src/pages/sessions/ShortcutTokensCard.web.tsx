// Browser: the tokens that let an iPhone Shortcut start the climate. A new one is shown once, with how to use it.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useOnMount } from '@hooks/useOnMount';
import {
  sessionsApi,
  type ShortcutRecipe,
  type ShortcutToken,
} from '@api/endpoints/sessions';
import { tr } from '@i18n/useT';
import { copyText } from '@platform/clipboard';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { when } from './sessionText';
import { SmartphoneIcon } from '@components/icons/lucide';
/** What the car stores for a token created without a name. */
const UNNAMED = 'iPhone Shortcut';

const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`shortcuts.${key}`, args);

interface Created {
  token: string;
  recipe: ShortcutRecipe;
}

function Recipe({ recipe }: { recipe: ShortcutRecipe }) {
  const t = useWebTokens();
  const text = {
    color: t.onSurfaceVariant,
    fontSize: sizes.fs.label,
    lineHeight: sizes.fs.label * 1.45,
  };
  const code = (value: string) => (
    <Text selectable style={[text, styles.code, { color: t.onSurface }]}>
      {value}
    </Text>
  );
  const url = `${window.location.origin}${
    recipe.path || '/api/vehicle/climate-preset'
  }`;
  const steps: React.ReactNode[] = [
    say('step1'),
    <>
      {say('step2')} {code(url)}
    </>,
    say('step3'),
    code(`${recipe.header || 'Authorization'}: ${recipe.headerValue ?? ''}`),
    say('step4'),
    code(JSON.stringify(recipe.body ?? {}, null, 2)),
    say('step4_steering'),
    say('step5'),
  ];
  return (
    <>
      {steps.map((step, i) => (
        <View key={i} style={styles.step}>
          <Text style={[text, styles.stepNumber]}>{i + 1}.</Text>
          <Text style={[text, styles.stepText]}>{step}</Text>
        </View>
      ))}
    </>
  );
}

export default function ShortcutTokensCard() {
  const t = useWebTokens();
  const compact = useCompact();
  const [tokens, setTokens] = useState<ShortcutToken[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [label, setLabel] = useState('');
  const [created, setCreated] = useState<Created | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => {
    sessionsApi
      .tokens()
      .then(list => {
        setTokens(list);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  };
  useOnMount(load);

  const create = async () => {
    setBusy('create');
    try {
      const made = await sessionsApi.createToken(label.trim());
      setCreated({ token: made.token ?? '', recipe: made.recipe ?? {} });
      setTokens(made.tokens ?? []);
      setFailed(false);
      setLabel('');
    } catch (e) {
      showToast((e as Error).message || say('create_failed'), 'error');
    } finally {
      setBusy(null);
    }
  };
  const revoke = async (id: string) => {
    setBusy(id);
    try {
      setTokens(await sessionsApi.revokeToken(id));
      showToast(say('revoked'), 'success');
    } catch {
      showToast(say('revoke_failed'), 'error');
    } finally {
      setBusy(null);
    }
  };
  const copy = async () => {
    if (created && (await copyText(created.token)))
      showToast(say('copied'), 'success');
  };

  const quiet = [
    styles.quiet,
    { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
  ];
  return (
    <WCard icon={SmartphoneIcon} title={say('title')}>
      <SettingDesc text={say('subtitle')} />
      <View style={styles.gap} />
      <SettingDesc text={say('warning')} />
      <View style={[styles.create, compact && styles.createStacked]}>
        <View style={!compact && styles.grow}>
          <TextInputField
            stretch
            value={label}
            maxLength={48}
            placeholder={say('default_label')}
            label={say('default_label')}
            onChangeText={setLabel}
          />
        </View>
        <WButton
          secondary
          label={say('create')}
          disabled={busy !== null}
          onPress={create}
        />
      </View>
      {created && (
        <View style={[styles.created, { backgroundColor: t.cssWell }]}>
          <Text style={{ color: t.warning, fontSize: sizes.fs.label }}>
            {say('shown_once')}
          </Text>
          <Text
            selectable
            style={[
              styles.token,
              {
                color: t.onSurface,
                fontSize: sizes.fs.label,
                backgroundColor: t.tile,
              },
            ]}
          >
            {created.token}
          </Text>
          <View style={styles.buttons}>
            <WButton secondary label={say('copy')} onPress={copy} />
            <WButton
              secondary
              label={say('done')}
              onPress={() => setCreated(null)}
            />
          </View>
          <Text
            style={[
              styles.recipeTitle,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {say('recipe_title')}
          </Text>
          <Recipe recipe={created.recipe} />
        </View>
      )}
      {tokens?.map((token, i) => (
        <SettingRow
          key={token.id}
          last={i === tokens.length - 1}
          name={
            token.label && token.label !== UNNAMED
              ? token.label
              : say('default_label')
          }
          desc={[
            `${say('last_used', {
              date: token.lastUsedAt ? when(token.lastUsedAt) : say('never'),
            })} · ${say('expires', { date: when(token.expiresAt) })}`,
          ]}
          control={
            <WButton
              danger
              label={say('revoke')}
              disabled={busy !== null}
              onPress={() => revoke(token.id)}
            />
          }
        />
      ))}
      {tokens?.length === 0 && <Text style={quiet}>{say('empty')}</Text>}
      {failed && <Text style={quiet}>{say('load_failed')}</Text>}
    </WCard>
  );
}

const styles = StyleSheet.create({
  gap: { height: 6 },
  quiet: { paddingTop: 14, paddingBottom: 4 },
  create: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 16,
  },
  createStacked: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  grow: { flex: 1 },
  created: { padding: 16, borderRadius: 12 },
  token: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    fontFamily: 'monospace',
    // @ts-expect-error browser only: a token has no spaces to break at.
    wordBreak: 'break-all',
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  recipeTitle: { marginTop: 16, marginBottom: 4, fontWeight: '600' },
  step: { flexDirection: 'row', marginTop: 6 },
  stepNumber: { width: 22 },
  stepText: { flex: 1 },
  code: { fontFamily: 'monospace', wordBreak: 'break-all' },
});
