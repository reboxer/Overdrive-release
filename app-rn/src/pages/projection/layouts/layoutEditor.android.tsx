// Car: a layout's name, and the app and density of each pane.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ClusterApp, Preset } from '@api/endpoints/projection';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { showDialog } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';
import { useDialogControl } from '@components/dialog/DialogHost';
import Icon from '@components/icons/Icon';
import { wholeNumber } from '../apps/appTools';
import LayoutPreview from './LayoutPreview';
import { paneApps, paneLabel, saveLayout } from './layouts';
import { say } from './layoutText';
import { Body, Title, ToolCard } from '../parts';

const NAME_MAX = 80;

interface Draft {
  name: string;
  packages: string[];
  dpis: string[];
  setErrors: (errors: Errors) => void;
}

interface Errors {
  name?: string;
  apps?: (string | undefined)[];
  dpis?: (string | undefined)[];
}

export async function openLayoutEditor(preset: Preset) {
  const apps = await paneApps();
  const draft: Draft = {
    name: preset.name,
    packages: preset.slots.map(p => p.package),
    dpis: preset.slots.map(p => String(p.dpi)),
    setErrors: () => undefined,
  };
  showDialog({
    title: say('title'),
    message: say('editor_intro'),
    wide: true,
    content: <Editor preset={preset} apps={apps} draft={draft} />,
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      {
        id: 'save',
        label: tr('projection.tools_save'),
        primary: true,
        onPress: () => {
          const errors = check(draft, apps);
          draft.setErrors(errors);
          if (Object.keys(errors).length) return false;
          return saveLayout({
            ...preset,
            name: draft.name.trim(),
            slots: preset.slots.map((p, i) => ({
              ...p,
              package: draft.packages[i],
              dpi: Number(draft.dpis[i]),
            })),
          });
        },
      },
    ],
  });
}

/** The first thing wrong, as the car's own checks go: name, apps, each app once, density. */
function check({ name, packages, dpis }: Draft, apps: ClusterApp[]): Errors {
  const title = name.trim();
  if (!title || title.length > NAME_MAX) return { name: say('name_required') };
  const missing = packages.map(pkg =>
    !pkg
      ? say('choose_app')
      : apps.some(a => a.package === pkg)
      ? undefined
      : say('app_unavailable'),
  );
  if (missing.some(Boolean)) return { apps: missing };
  const twice = packages.map(pkg =>
    packages.filter(p => p === pkg).length > 1 ? say('assign_apps') : undefined,
  );
  if (twice.some(Boolean)) return { apps: twice };
  const wrong = dpis.map(text => {
    const dpi = wholeNumber(text);
    return dpi === null || dpi < 96 || dpi > 480 ? say('dpi_range') : undefined;
  });
  return wrong.some(Boolean) ? { dpis: wrong } : {};
}

function Editor({
  preset,
  apps,
  draft,
}: {
  preset: Preset;
  apps: ClusterApp[];
  draft: Draft;
}) {
  const t = useTheme();
  const [name, setName] = useState(draft.name);
  const [packages, setPackages] = useState(draft.packages);
  const [dpis, setDpis] = useState(draft.dpis);
  const [errors, setErrors] = useState<Errors>({});
  const [selected, setSelected] = useState<number>();
  Object.assign(draft, { name, packages, dpis, setErrors });

  const put = (list: string[], at: number, value: string) =>
    list.map((v, i) => (i === at ? value : v));
  const label = (pkg: string) =>
    pkg
      ? apps.find(a => a.package === pkg)?.label ??
        say('missing_app', { app: pkg })
      : '';
  const pick = async (at: number) => {
    const { package: saved } = preset.slots[at];
    const missing = saved && !apps.some(a => a.package === saved);
    const id = await showDialog({
      title: say('slot', { n: at + 1 }),
      items: [...(missing ? [{ package: saved }] : []), ...apps].map(a => ({
        id: a.package,
        label: label(a.package),
      })),
      selectedItem: packages[at],
      actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
    });
    if (!id || id === 'cancel') return;
    setPackages(now => put(now, at, id));
    setSelected(at);
    setErrors(now => ({ ...now, apps: undefined }));
  };

  // What the car's checks refuse can be out of sight.
  const { reveal } = useDialogControl();
  const top = useRef<View>(null);
  const cards = useRef<(View | null)[]>([]);
  useEffect(() => {
    const at = (errors.apps ?? errors.dpis)?.findIndex(Boolean) ?? -1;
    if (errors.name) reveal(top.current);
    else if (at >= 0) reveal(cards.current[at]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors]);

  return (
    <View ref={top} style={styles.list}>
      <OutlinedField
        label={say('name')}
        value={name}
        error={errors.name}
        onChangeText={text => {
          setName(text);
          setErrors({ ...errors, name: undefined });
        }}
      />
      <ToolCard>
        <Title>{say('preview_title')}</Title>
        <LayoutPreview
          panes={preset.slots}
          labels={packages.map((pkg, i) => paneLabel(i, label(pkg)))}
          selected={selected}
          onSelect={i => {
            setSelected(i);
            reveal(cards.current[i]);
            pick(i);
          }}
        />
      </ToolCard>
      <View style={styles.panes}>
        {preset.slots.map((slot, i) => (
          <View
            key={slot.id}
            ref={card => {
              cards.current[i] = card;
            }}
            style={styles.pane}
          >
            <ToolCard>
              <Title>{say('slot', { n: i + 1 })}</Title>
              <OutlinedField
                label={say('app_label')}
                value={label(packages[i]) || say('choose_app')}
                error={errors.apps?.[i]}
                onPress={() => pick(i)}
                right={
                  <View style={styles.arrow}>
                    <Icon name="expand" size={24} color={t.onSurfaceVariant} />
                  </View>
                }
              />
              <OutlinedField
                label={say('dpi')}
                value={dpis[i]}
                keyboardType="number-pad"
                error={errors.dpis?.[i]}
                onChangeText={text => {
                  setDpis(put(dpis, i, text));
                  setErrors({ ...errors, dpis: undefined });
                }}
              />
              <Body>{say('dpi_help')}</Body>
            </ToolCard>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, paddingTop: 12 },
  panes: { flexDirection: 'row', gap: 12 },
  pane: { flex: 1 },
  arrow: { paddingEnd: 12 },
});
