// Car: Projection tools: navigation guidance, an app's display size, the keyboard (ProjectionAppTools).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { clusterToolsApi as api } from '@api/endpoints/projection';
import { tr } from '@i18n/useT';
import { projectionNative as app } from '@platform/projectionNative';
import { showToast } from '@platform/toast';
import { showDialog } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';
import { useDialogControl } from '@components/dialog/DialogHost';
import type { IconName } from '@components/icons/Icon';
import { cluster } from '../clusterSession';
import { Body, Btn, OpenRow, SwitchLine, Title, ToolCard } from '../parts';

const say = (name: string) => tr(`projection.${name}`);
const unavailable = () => showToast(say('tools_daemon_unavailable'), 'error');
const cancel = () => ({ id: 'cancel', label: tr('common.action_cancel') });

/** `pkg`: the app whose display size it sets; '' when none was chosen yet. */
export function openAppTools(pkg: string) {
  showDialog({
    title: say('tools_dialog_title'),
    message: say('tools_description'),
    wide: true,
    content: <ToolList pkg={pkg} />,
    actions: [cancel()],
  });
}

function ToolList({ pkg }: { pkg: string }) {
  const { close } = useDialogControl();
  const leave = (then: () => void) => {
    close(null);
    then();
  };
  const tool = (
    icon: IconName,
    title: string,
    desc: string,
    onPress: () => void,
  ) => (
    <ToolCard flush>
      <OpenRow
        icon={icon}
        title={say(title)}
        desc={say(desc)}
        onPress={onPress}
      />
    </ToolCard>
  );
  return (
    <View style={styles.list}>
      {tool('route', 'tools_navigation', 'tools_navigation_description', () =>
        leave(openGuidance),
      )}
      {tool('crop_free', 'tools_density', 'tools_density_description', () =>
        pkg
          ? leave(() => openDensity(pkg))
          : showToast(say('tools_select_app'), 'warn'),
      )}
      {tool('keyboard', 'app_keyboard', 'tools_keyboard_description', () =>
        leave(app.openKeyboard),
      )}
    </View>
  );
}

function DensityField({
  start,
  draft,
  failed,
}: {
  start: number;
  draft: DensityDraft;
  failed: string | null;
}) {
  const [text, setText] = useState(String(start));
  const [error, setError] = useState<string | null>(null);
  draft.text = text;
  draft.setError = setError;
  return (
    <View style={styles.list}>
      {!!failed && <Body>{failed}</Body>}
      <OutlinedField
        label={say('tools_density_value')}
        value={text}
        keyboardType="number-pad"
        error={error}
        onChangeText={next => {
          setText(next);
          setError(null);
        }}
      />
      <Body>{say('tools_density_default')}</Body>
    </View>
  );
}

interface DensityDraft {
  text: string;
  setError: (error: string | null) => void;
}

/** A whole number as the field holds it, or null. */
export const wholeNumber = (text: string) =>
  /^\d+$/.test(text.trim()) ? Number(text) : null;

async function openDensity(pkg: string) {
  const reply = await api.density(pkg);
  if (!reply) return unavailable();
  const label = cluster.state.apps?.find(a => a.package === pkg)?.label ?? pkg;
  const dpi = reply.dpi ?? 0;
  const last = reply.density?.lastApplication;
  const failed =
    last?.package === pkg &&
    (last.requestedDpi ?? 0) === dpi &&
    last.state === 'failed';
  const draft: DensityDraft = { text: '', setError: () => undefined };
  showDialog({
    title: say('tools_density'),
    message: tr('projection.density_description', { density: label }),
    wide: true,
    content: (
      <DensityField
        start={dpi}
        draft={draft}
        failed={
          failed
            ? tr('projection.density_not_applied', {
                reason: last.reason ?? '',
              })
            : null
        }
      />
    ),
    actions: [
      cancel(),
      {
        id: 'save',
        label: say('tools_save'),
        primary: true,
        onPress: async () => {
          const next = wholeNumber(draft.text);
          if (next === null || (next !== 0 && (next < 96 || next > 480))) {
            draft.setError(say('density_range'));
            return false;
          }
          draft.setError(null);
          if (!(await api.saveDensity(pkg, next))) {
            draft.setError(say('tools_save_failed'));
            return false;
          }
          showToast(say('density_saved'), 'success');
          return true;
        },
      },
    ],
  });
}

interface GuidanceDraft {
  hud: boolean;
  strip: boolean;
  di5Hud: boolean;
}

function Guidance({
  draft,
  hudSupported,
  stripSupported,
  di5HudSupported,
}: {
  draft: GuidanceDraft;
  hudSupported: boolean;
  stripSupported: boolean;
  di5HudSupported: boolean;
}) {
  const [hud, setHud] = useState(draft.hud);
  const [strip, setStrip] = useState(draft.strip);
  const [di5Hud, setDi5Hud] = useState(draft.di5Hud);
  const { close } = useDialogControl();
  Object.assign(draft, { hud, strip, di5Hud });
  const card = (
    name: 'di3' | 'di5' | 'di5_hud',
    value: boolean,
    onChange: (on: boolean) => void,
    supported: boolean,
  ) => (
    <ToolCard>
      <SwitchLine
        title={say(`tools_${name}_title`)}
        desc={
          say(`tools_${name}_description`) +
          (supported
            ? ''
            : `\n${say(`tools_${name === 'di3' ? 'di3' : 'di5'}_only`)}`)
        }
        value={value}
        onChange={onChange}
        disabled={!supported}
      />
    </ToolCard>
  );
  return (
    <View style={styles.list}>
      {card('di3', hud, setHud, hudSupported)}
      {card('di5', strip, setStrip, stripSupported)}
      {card('di5_hud', di5Hud, setDi5Hud, di5HudSupported)}
      <ToolCard>
        <Title>{say('tools_setup')}</Title>
        <Body>
          {say(
            !hudSupported && (stripSupported || di5HudSupported)
              ? 'guidance_setup_di5'
              : 'guidance_setup',
          )}
        </Body>
      </ToolCard>
      <Btn
        label={say('guidance_notifications')}
        onPress={async () => {
          if (await app.openNotificationAccess()) close(null);
          else await askNotificationAccess();
        }}
      />
    </View>
  );
}

/** No Android screen for it on this car: the car service switches it. */
async function askNotificationAccess() {
  const on = await app.hasNotificationAccess();
  await showDialog({
    title: say('guidance_notifications'),
    message: say(`notification_access_${on ? 'on' : 'off'}`),
    actions: [
      cancel(),
      {
        id: 'change',
        label: say(`notification_access_${on ? 'turn_off' : 'allow'}`),
        primary: true,
        onPress: async () => {
          const ok = await api.setNotificationAccess(!on);
          showToast(
            say(
              `notification_access_${
                ok ? (on ? 'stopped' : 'allowed') : 'failed'
              }`,
            ),
            ok ? 'success' : 'error',
          );
          return ok;
        },
      },
    ],
  });
}

async function openGuidance() {
  const now = await api.guidance();
  if (!now) return unavailable();
  const draft: GuidanceDraft = {
    hud: !!now.enabled,
    strip: !!now.di5StripEnabled,
    di5Hud: !!now.di5HudEnabled,
  };
  showDialog({
    title: say('tools_navigation'),
    wide: true,
    content: (
      <Guidance
        draft={draft}
        hudSupported={!!now.windshieldHudSupported}
        stripSupported={!!now.di5StripExperimental}
        di5HudSupported={!!now.di5HudSupported}
      />
    ),
    actions: [
      cancel(),
      {
        id: 'save',
        label: say('tools_save'),
        primary: true,
        onPress: async () => {
          const ok = await api.saveGuidance({
            enabled: draft.hud,
            di5StripEnabled: draft.strip,
            di5HudEnabled: draft.di5Hud,
          });
          showToast(
            say(ok ? 'guidance_saved' : 'tools_save_failed'),
            ok ? 'success' : 'error',
          );
          return ok;
        },
      },
    ],
  });
}

const styles = StyleSheet.create({ list: { gap: 12, paddingTop: 12 } });
