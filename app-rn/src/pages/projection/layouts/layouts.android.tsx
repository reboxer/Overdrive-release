// Car: cluster layouts, two or three apps side by side: start, stop, create and edit them (ProjectionLayoutTools).
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  clusterToolsApi as api,
  projectionApi,
  type LayoutStatus,
  type Pane,
  type Preset,
} from '@api/endpoints/projection';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { confirm, showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import { cluster } from '../clusterSession';
import { openLayoutEditor } from './layoutEditor';
import LayoutPreview from './LayoutPreview';
import { reasonText, say } from './layoutText';
import { Body, Btn, Title, ToolCard } from '../parts';

/** The RoadSense map is a pane like any app, under OverDrive's own package. */
const OWN_PACKAGE = 'com.overdrive.app';
const STATUS = ['clusterLayout'];
const WATCH_MS = 120000;

const refused = (r: Partial<LayoutStatus> & { error?: string }) =>
  showToast(
    say('request_failed', {
      reason:
        reasonText(r) || r.error || tr('projection.tools_daemon_unavailable'),
    }),
    'error',
  );

const appName = (pkg: string) =>
  pkg === OWN_PACKAGE
    ? say('roadsense')
    : cluster.state.apps?.find(a => a.package === pkg)?.label ?? pkg;

/** What a pane shows in a preview: its number, and its app once it has one. */
export const paneLabel = (index: number, app: string) =>
  app
    ? say('preview_pane', { n: index + 1, app })
    : say('slot', { n: index + 1 });

export async function openLayouts() {
  const status = await api.layouts();
  if (!status)
    return showToast(tr('projection.tools_daemon_unavailable'), 'error');
  queries.setQueryData(STATUS, status);
  showDialog({
    title: say('title'),
    wide: true,
    content: <Layouts first={status} presets={status.presets ?? []} />,
    actions: [{ id: 'ok', label: tr('common.dialog_ok'), primary: true }],
  });
}

/** Asks the car for a change, then shows the list as it now is. */
async function change(ask: Promise<Partial<LayoutStatus>>) {
  const r = await ask;
  if (!r.success) refused(r);
  openLayouts();
}

const isRunning = (s: LayoutStatus, id: string) =>
  !!s.active && s.presetId === id;

function Layouts({
  first,
  presets,
}: {
  first: LayoutStatus;
  presets: Preset[];
}) {
  const { close } = useDialogControl();
  const [until] = useState(() => Date.now() + WATCH_MS);
  const { data } = useRead(STATUS, api.layoutStatus, {
    every: s => (Date.now() > until ? false : (s ?? first).busy ? 1000 : 3000),
    fresh: 1000,
  });
  const now = data ?? first;
  const setNow = (s: LayoutStatus) => queries.setQueryData(STATUS, s);
  const told = useRef('');

  const failed = !!now.failure && !now.active;
  useEffect(() => {
    const key = `${now.generation}:${now.failure}`;
    if (!failed || told.current === key) return;
    told.current = key;
    refused(now);
  }, [failed, now]);

  const { active, busy, supported } = now;
  const state = failed
    ? say('failed')
    : busy
    ? say('busy', { state: now.phase ?? '' })
    : active
    ? say('active', {
        name:
          presets.find(p => p.id === now.presetId)?.name ?? now.presetId ?? '',
      })
    : say('idle');
  const details = [now.platform, reasonText(now)].filter(Boolean).join(' · ');
  const unavailable = reasonText(now) || say('unavailable');

  const leave = (then: () => void) => {
    close(null);
    then();
  };
  /** The list can be out of date by the time a button is pressed. */
  const act = async (preset: Preset, what: 'start' | 'edit' | 'delete') => {
    const fresh = await api.layoutStatus();
    if (!fresh) return refused({});
    setNow(fresh);
    if (what === 'start') {
      if (!fresh.supported)
        return showToast(reasonText(fresh) || say('unavailable'), 'error');
      if (fresh.busy)
        return showToast(say('busy', { state: fresh.phase ?? '' }), 'warn');
      return leave(() => change(api.startLayout(preset.id)));
    }
    if (fresh.busy || isRunning(fresh, preset.id))
      return showToast(say('stop_to_edit'), 'warn');
    leave(() => (what === 'edit' ? openLayoutEditor(preset) : remove(preset)));
  };

  return (
    <View style={styles.list}>
      <Body>{say('intro')}</Body>
      <ToolCard>
        <Title>{state}</Title>
        {!!details && <Body>{details}</Body>}
        {(active || busy) && (
          <>
            <Body>{say('touch_help')}</Body>
            <Btn
              label={say('stop')}
              onPress={() => leave(() => change(api.stopLayout()))}
            />
          </>
        )}
      </ToolCard>
      <Btn label={say('new')} primary onPress={() => leave(chooseTemplate)} />
      <Title>{say('saved_presets')}</Title>
      {!presets.length && (
        <ToolCard>
          <Title>{say('empty_title')}</Title>
          <Body>{say('empty')}</Body>
        </ToolCard>
      )}
      {presets.map(p => {
        const running = isRunning(now, p.id);
        const names = p.slots.map(slot => appName(slot.package));
        const why = busy
          ? say('wait')
          : running
          ? say('stop_to_edit')
          : supported
          ? ''
          : unavailable;
        return (
          <ToolCard key={p.id}>
            <View>
              <Title>{p.name || p.id}</Title>
              <Body>
                {say(
                  running
                    ? 'running'
                    : busy
                    ? 'wait'
                    : supported
                    ? 'ready'
                    : 'unavailable',
                )}
              </Body>
            </View>
            <LayoutPreview
              panes={p.slots}
              labels={names.map((name, i) => paneLabel(i, name))}
            />
            <Body>
              {names
                .map((name, i) => say('pane_app', { n: i + 1, app: name }))
                .join('\n')}
            </Body>
            <View style={styles.buttons}>
              <Btn
                label={say('start')}
                primary
                disabled={!supported || busy || running}
                onPress={() => act(p, 'start')}
              />
              <Btn
                label={say('edit')}
                disabled={busy || running}
                onPress={() => act(p, 'edit')}
              />
              <Btn
                label={say('delete')}
                disabled={busy || running}
                onPress={() => act(p, 'delete')}
              />
            </View>
            {!!why && <Body>{why}</Body>}
          </ToolCard>
        );
      })}
    </View>
  );
}

async function remove(preset: Preset) {
  const yes = await confirm({
    title: say('delete'),
    message: say('delete_confirm', { name: preset.name }),
    confirmLabel: say('delete'),
    cancelLabel: tr('common.action_cancel'),
  });
  if (!yes) return;
  const now = await api.layoutStatus();
  if (!now) return refused({});
  if (now.busy || isRunning(now, preset.id)) {
    showToast(say('stop_to_edit'), 'warn');
    openLayouts();
  } else change(api.deleteLayout(preset.id));
}

type Place = [x: number, y: number, width: number, height: number];

const TEMPLATES: [title: string, places: Place[]][] = [
  [
    'two_columns',
    [
      [0, 0, 5000, 10000],
      [5000, 0, 5000, 10000],
    ],
  ],
  [
    'three_columns',
    [
      [0, 0, 3333, 10000],
      [3333, 0, 3333, 10000],
      [6666, 0, 3334, 10000],
    ],
  ],
  [
    'main_two',
    [
      [0, 0, 6500, 10000],
      [6500, 0, 3500, 5000],
      [6500, 5000, 3500, 5000],
    ],
  ],
];

const panesOf = (places: Place[]): Pane[] =>
  places.map(([x, y, width, height], i) => ({
    id: `pane${i + 1}`,
    package: '',
    x,
    y,
    width,
    height,
    dpi: 160,
  }));

/** A random id in the form the car keeps its own (UUID version 4). */
const newId = () =>
  'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );

function chooseTemplate() {
  showDialog({
    title: say('new'),
    message: say('template_intro'),
    wide: true,
    content: <Templates />,
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  });
}

function Templates() {
  const { close } = useDialogControl();
  return (
    <View style={styles.templates}>
      {TEMPLATES.map(([title, places]) => {
        const slots = panesOf(places);
        return (
          <View key={title} style={styles.template}>
            <ToolCard>
              <Title>{say(title)}</Title>
              <LayoutPreview
                panes={slots}
                labels={slots.map((_, i) => String(i + 1))}
              />
              <Btn
                label={say('use_template')}
                primary
                onPress={() => {
                  close(null);
                  openLayoutEditor({ id: newId(), name: '', slots });
                }}
              />
            </ToolCard>
          </View>
        );
      })}
    </View>
  );
}

/** Saves an edited layout; false keeps the editor open. */
export async function saveLayout(preset: Preset): Promise<boolean> {
  const r = await api.saveLayout(preset);
  if (!r.success) {
    refused(r);
    return false;
  }
  showToast(say('saved'), 'success');
  openLayouts();
  return true;
}

/** Every app a pane can take, the RoadSense map first. */
export async function paneApps() {
  const reply = await projectionApi.apps();
  const apps = (reply?.apps ?? []).filter(
    a => a.package && a.package !== OWN_PACKAGE,
  );
  if (!apps.length) showToast(say('no_apps'), 'warn');
  return [{ package: OWN_PACKAGE, label: say('roadsense') }, ...apps];
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  templates: { flexDirection: 'row', gap: 12, paddingTop: 12 },
  template: { flex: 1 },
});
