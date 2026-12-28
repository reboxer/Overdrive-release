// Car: the update dialogs (UpdateDialog): a new version, the archive to pick from, and the running install.
import React, { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Renderer, useMarkdown } from 'react-native-marked';
import { ProgressBar } from 'react-native-paper';
import type { UpdateCheck, UpdateVersion } from '@api/endpoints/update';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { showDialog } from '@components/dialog/dialog';
import { DialogItem } from '@components/dialog/dialogLook';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';

const later = () => ({ id: 'later', label: tr('about.update_dialog_later') });
const install = () => ({
  id: 'install',
  label: tr('about.update_dialog_install_now'),
  primary: true,
});

/** With the gap after a bullet that classic has. */
class NotesRenderer extends Renderer {
  listItem(children: ReactNode[]) {
    return super.listItem(children, styles.item);
  }
}
const renderer = new NotesRenderer({ selectable: false });

function Notes({ text }: { text: string }) {
  const t = useTheme();
  const body = {
    ...m3.bodyMedium,
    lineHeight: 22,
    color: t.onSurfaceVariant,
  };
  const heading = {
    ...body,
    fontWeight: 'bold' as const,
    marginVertical: 4,
    paddingBottom: 0,
    borderBottomWidth: 0,
  };
  return useMarkdown(text, {
    renderer,
    theme: {
      colors: {
        text: t.onSurfaceVariant,
        link: t.primary,
        code: t.surfaceContainerHighest,
        border: t.outlineVariant,
      },
    },
    styles: {
      text: body,
      li: body,
      strong: { ...body, fontWeight: 'bold' },
      link: { ...body, fontStyle: 'normal', color: t.primary },
      paragraph: { paddingVertical: 4 },
      h1: { ...heading, fontSize: 17, lineHeight: 26 },
      h2: { ...heading, fontSize: 17, lineHeight: 26 },
      h3: { ...heading, fontSize: 15.5, lineHeight: 24 },
    },
  }).map((part, i) => <React.Fragment key={i}>{part}</React.Fragment>);
}

function Available({ update }: { update: UpdateCheck }) {
  const t = useTheme();
  const muted = { color: t.onSurfaceVariant };
  const notes = update.releaseNotes?.trim();
  return (
    <View style={[styles.body, { backgroundColor: t.surfaceContainerHigh }]}>
      <View style={styles.header}>
        <Icon name="update" size={40} color={t.primary} />
        <View style={styles.flex}>
          <Text
            accessibilityRole="header"
            style={[m3.headlineSmall, { color: t.onSurface }]}
          >
            {tr('about.update_dialog_available_title')}
          </Text>
          <Text style={[m3.bodySmall, styles.subtitle, muted]}>
            {tr('about.update_dialog_subtitle')}
          </Text>
        </View>
      </View>
      <View
        style={[
          styles.versions,
          { backgroundColor: t.surfaceContainerHighest },
        ]}
      >
        <View style={styles.flex}>
          <Text style={[m3.labelSmall, muted]}>
            {tr('about.update_dialog_current_label')}
          </Text>
          <Text style={[m3.titleMedium, styles.version, muted]}>
            {update.currentVersion}
          </Text>
        </View>
        <View style={styles.arrow}>
          <Icon name="arrow_down" size={24} color={t.primary} />
        </View>
        <View style={styles.flex}>
          <Text style={[m3.labelSmall, { color: t.primary }]}>
            {tr('about.update_dialog_new_label')}
          </Text>
          <Text
            style={[
              m3.titleMedium,
              styles.version,
              styles.bold,
              { color: t.onSurface },
            ]}
          >
            {update.remoteVersion}
          </Text>
        </View>
      </View>
      {!!notes && (
        <>
          <Text style={[m3.labelLarge, styles.label, { color: t.onSurface }]}>
            {tr('about.update_dialog_whats_new')}
          </Text>
          <ScrollView style={styles.notes} nestedScrollEnabled>
            <Notes text={notes} />
          </ScrollView>
        </>
      )}
    </View>
  );
}

/** Whether to install it now. */
export async function offerUpdate(update: UpdateCheck): Promise<boolean> {
  const pressed = await showDialog({
    wide: true,
    bleed: true,
    content: <Available update={update} />,
    actions: [later(), install()],
  });
  return pressed === 'install';
}

function Versions({
  versions,
  first,
  onPick,
}: {
  versions: UpdateVersion[];
  first: string;
  onPick: (tag: string) => void;
}) {
  const [picked, setPicked] = useState(first);
  return versions.map(({ version, tag, relation }) => {
    const label = version || tag;
    return (
      <DialogItem
        key={tag}
        label={
          relation === 'current' || relation === 'older'
            ? tr(`about.update_picker_${relation}_suffix`, { value: label })
            : label
        }
        selected={tag === picked}
        onPress={() => {
          setPicked(tag);
          onPick(tag);
        }}
      />
    );
  });
}

/** The tag of the version to install, newer or older. */
export async function pickVersion(
  versions: UpdateVersion[],
): Promise<string | null> {
  const title = tr('about.update_picker_title');
  if (!versions.length) {
    await showDialog({
      title,
      message: tr('about.update_picker_empty'),
      actions: [{ id: 'ok', label: tr('common.dialog_ok'), primary: true }],
    });
    return null;
  }
  const installed = versions.find(v => v.relation === 'current');
  let tag = (installed ?? versions[0]).tag;
  const pressed = await showDialog({
    icon: 'update',
    iconStart: true,
    title,
    wide: true,
    bleed: true,
    content: (
      <Versions
        versions={versions}
        first={tag}
        onPick={next => {
          tag = next;
        }}
      />
    ),
    actions: [later(), install()],
  });
  return pressed === 'install' ? tag : null;
}

export interface InstallStep {
  text: string;
  icon: IconName;
  /** 0-100; absent while it can't be told. */
  percent?: number;
  failed?: boolean;
}

export function InstallProgress({ text, icon, percent, failed }: InstallStep) {
  const t = useTheme();
  const unknown = percent === undefined && !failed;
  return (
    <View style={[styles.body, { backgroundColor: t.surfaceContainerHigh }]}>
      <View style={styles.step}>
        <Icon name={icon} size={28} color={failed ? t.error : t.primary} />
        <Text style={[m3.titleMedium, styles.flex, { color: t.onSurface }]}>
          {text}
        </Text>
      </View>
      <ProgressBar
        // Its two animations share one value: a fresh bar for each.
        key={unknown ? 'sweep' : 'bar'}
        progress={(percent ?? 0) / 100}
        indeterminate={unknown}
        color={t.primary}
        style={[styles.bar, { backgroundColor: t.surfaceContainerHighest }]}
      />
      <Text
        style={[m3.labelMedium, styles.percent, { color: t.onSurfaceVariant }]}
      >
        {percent === undefined ? '' : `${percent}%`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { padding: 24 },
  item: { flexShrink: 1, paddingStart: 6 },
  bold: { fontWeight: 'bold' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 18,
  },
  subtitle: { marginTop: 2 },
  versions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 8,
  },
  version: { marginTop: 1, fontFamily: 'monospace' },
  arrow: { marginHorizontal: 8, transform: [{ rotate: '270deg' }] },
  label: { marginBottom: 6 },
  notes: { maxHeight: 220 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bar: { height: 8, marginTop: 20, borderRadius: 4 },
  percent: { marginTop: 6, textAlign: 'right' },
});
