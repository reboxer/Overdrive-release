// Shared: what the car's screen shows when something happens.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { canPickFile, pickFile } from '@platform/pickFile';
import { sizes } from '@theme/sizes';
import AuthImage from '@components/media/AuthImage';
import InfoNote from '@components/feedback/InfoNote';
import SettingRow from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useWebTokens } from '@theme/webTokens';
import SettingHint from '@components/rows/SettingHint';
import { tr } from '@i18n/useT';
import { SliderRow, SwitchRow } from '@components/rows/controlRows';
import { deterrent, uploadBlob } from '../survGeneral';
import { useSurv } from '../survStore';
import { Caption, ICON, THEMES, THEME_BASE } from './parts';

function AssetPreview() {
  const t = useWebTokens();
  const { path, type, rev } = useSurv(
    useShallow(s => ({
      path: s.config.screenDeterrentImagePath,
      type: s.config.screenDeterrentAssetType,
      rev: s.assetRev,
    })),
  );
  const [failed, setFailed] = useState<number | null>(null);
  const video = type === 'video' || /\.mp4$/i.test(path);
  return (
    <View style={styles.preview}>
      {!video && failed !== rev && (
        <AuthImage
          path={`/api/surveillance/screen-deterrent/image?t=${rev}`}
          style={[styles.asset, { backgroundColor: t.cssWell }]}
          onError={() => setFailed(rev)}
        />
      )}
      <Caption
        text={
          video
            ? tr('surveillance.screen_deterrent_preview_label_video')
            : tr('surveillance.screen_deterrent_preview_label')
        }
      />
    </View>
  );
}

export function ScreenDeterrentCard() {
  const t = useWebTokens();
  const { c, themes } = useSurv(
    useShallow(s => ({ c: s.config, themes: s.themes })),
  );
  const on = !!c.screenDeterrentEnabled;
  const hasImage = !!c.screenDeterrentHasImage;
  const dur = Number(c.screenDeterrentDurationSeconds) || 8;
  const upload = async () => {
    const file = await pickFile(
      'image/png,image/jpeg,image/webp,image/gif,video/mp4',
    );
    if (file) uploadBlob((file as File).name || 'upload', file);
  };
  const themeLabel = (file: string) => {
    const st = themes[file];
    return st === 'busy'
      ? tr('surveillance.downloading')
      : st === 'ok'
      ? tr('surveillance.applied')
      : st === 'fail'
      ? tr('surveillance.failed')
      : tr('surveillance.download_set');
  };
  return (
    <WCard
      icon={ICON.monitor}
      title={tr('surveillance.screen_deterrent_title')}
      headerEnd={
        <StatusBadge
          state={on ? 'active' : 'inactive'}
          text={
            on
              ? tr('surveillance.screen_deterrent_on_badge')
              : tr('surveillance.screen_deterrent_off_badge')
          }
        />
      }
    >
      <SwitchRow
        name={tr('surveillance.screen_deterrent_enable')}
        desc={tr('surveillance.screen_deterrent_enable_desc')}
        value={on}
        onChange={v => deterrent.setScreenEnabled(v)}
      />
      <SliderRow
        name={tr('surveillance.screen_deterrent_duration')}
        desc={tr('surveillance.screen_deterrent_duration_desc')}
        min={3}
        max={30}
        value={dur}
        label={`${dur}s`}
        onChange={v => deterrent.previewDuration(v)}
        onRelease={v => deterrent.saveDuration(v)}
      />
      <View style={[styles.panel, { backgroundColor: t.cssWell }]}>
        <Text
          style={[
            styles.panelTitle,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {tr('surveillance.screen_deterrent_content_heading')}
        </Text>
        <Caption text={tr('surveillance.screen_deterrent_content_help')} />
        {hasImage && (
          <InfoNote
            warning
            text={tr('surveillance.screen_deterrent_override_banner')}
          />
        )}
        <SettingRow
          last
          stack
          name={tr('surveillance.screen_deterrent_message')}
          desc={tr('surveillance.screen_deterrent_message_desc')}
          control={
            <TextInputField
              value={c.screenDeterrentMessage || ''}
              placeholder={tr(
                'surveillance.screen_deterrent_message_placeholder',
              )}
              maxLength={120}
              disabled={hasImage}
              onChangeText={v => deterrent.setMessage(v)}
            />
          }
        />
        <View style={styles.or}>
          <View
            style={[styles.orLine, { backgroundColor: t.outlineVariant }]}
          />
          <Text
            style={{
              color: t.outline,
              fontSize: sizes.fs.caption,
              fontWeight: '700',
            }}
          >
            {tr('surveillance.screen_deterrent_or')}
          </Text>
          <View
            style={[styles.orLine, { backgroundColor: t.outlineVariant }]}
          />
        </View>
        <SettingRow
          last
          stack
          name={tr('surveillance.screen_deterrent_image')}
          desc={tr('surveillance.screen_deterrent_image_desc')}
        >
          <Text
            style={[
              styles.themesTitle,
              { color: t.onSurface, fontSize: sizes.fs.label },
            ]}
          >
            {tr('surveillance.themes_title')}
          </Text>
          <View style={styles.themes}>
            {THEMES.map(th => (
              <View
                key={th.file}
                style={[styles.theme, { backgroundColor: t.cssWell2 }]}
              >
                <Text
                  style={{
                    color: t.onSurface,
                    fontSize: sizes.fs.label,
                    fontWeight: '600',
                  }}
                >
                  {th.name}
                </Text>
                <WButton
                  label={themeLabel(th.file)}
                  disabled={!!themes[th.file]}
                  onPress={() =>
                    deterrent.downloadTheme(THEME_BASE + th.file, th.file)
                  }
                />
              </View>
            ))}
          </View>
        </SettingRow>
        <View style={styles.btnRow}>
          {canPickFile && (
            <WButton
              secondary
              label={
                hasImage
                  ? tr('surveillance.screen_deterrent_replace')
                  : tr('surveillance.screen_deterrent_upload')
              }
              onPress={upload}
            />
          )}
          {hasImage && (
            <WButton
              secondary
              danger
              label={tr('surveillance.screen_deterrent_remove')}
              onPress={() => deterrent.removeAsset()}
            />
          )}
        </View>
        {hasImage && <AssetPreview />}
        <View style={styles.btnRow}>
          <WButton
            secondary
            label={tr('surveillance.test_on_screen')}
            onPress={() => deterrent.test()}
          />
        </View>
      </View>
      <SettingHint text={tr('surveillance.screen_deterrent_hint')} />
    </WCard>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 14, padding: 16, marginTop: 8 },
  panelTitle: { fontWeight: '600' },
  or: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 8,
  },
  orLine: { flex: 1, height: 1 },
  themesTitle: { fontWeight: '600', marginTop: 10 },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  theme: { flexGrow: 1, flexBasis: 200, padding: 12, borderRadius: 12, gap: 8 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  preview: { alignItems: 'center', marginTop: 12 },
  asset: {
    width: '100%',
    maxWidth: 360,
    aspectRatio: 16 / 9,
    borderRadius: 12,
  },
});
