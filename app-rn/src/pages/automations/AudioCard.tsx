// Shared: the sounds the Play Audio action can use.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import {
  deleteSound,
  getSounds,
  playSound,
  uploadSound,
} from '@api/endpoints/audioLibrary';
import { carSizeText } from '@i18n/bytes';
import { tr } from '@i18n/useT';
import { canPickFile, pickFile } from '@platform/pickFile';
import { dataUrl } from '@platform/readFile';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import SettingRow from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { UploadIcon } from '@components/icons/lucide';

const say = (key: string) => tr(`automation.audio_${key}`);
const fail = (text: string) => showToast(text, 'error');
const MAX_BYTES = 48 * 1024 * 1024;
const KINDS = 'audio/*,video/mp4,.mp3,.wav,.m4a,.aac,.ogg';
const refused = () => ({ success: false, error: undefined });

async function preview(name: string) {
  const { success, error } = await playSound(name).catch(refused);
  if (!success) fail(error || say('preview_failed'));
}

async function upload(): Promise<boolean> {
  const file = (await pickFile(KINDS)) as (Blob & { name: string }) | null;
  if (!file) return false;
  if (file.size > MAX_BYTES) fail(say('too_large'));
  else if (!file.size) fail(say('empty'));
  else {
    let data: string;
    try {
      data = await dataUrl(file);
    } catch (e) {
      const why = (e as Error).message;
      fail(say('read_failed') + (why ? ` (${why})` : ''));
      return false;
    }
    const { success, error, replaced } = await uploadSound(
      file.name,
      data,
    ).catch(() => ({ ...refused(), replaced: false }));
    if (success)
      showToast(say(replaced ? 'upload_replaced' : 'upload_ok'), 'success');
    else fail(error || say('upload_failed'));
    return success;
  }
  return false;
}

async function remove(name: string): Promise<boolean> {
  const sure = await confirm({
    title: say('delete'),
    message: say('delete_confirm'),
    confirmLabel: say('delete'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!sure) return false;
  const { success, error } = await deleteSound(name).catch(refused);
  if (success) showToast(say('deleted'), 'success');
  else fail(error || say('delete_failed'));
  return success;
}

const SOUNDS = ['sounds'];
const readSounds = () =>
  getSounds().catch(e => {
    fail(say('list_failed'));
    throw e;
  });

export default function AudioCard() {
  const { data: sounds } = useRead(SOUNDS, readSounds);
  const [busy, setBusy] = useState(false);
  const then = async (work: Promise<boolean>) => {
    setBusy(true);
    if (await work) await readAgain(SOUNDS);
    setBusy(false);
  };
  return (
    <WCard title={say('library_title')}>
      <SettingRow
        name={say('library')}
        desc={[
          say('library_desc'),
          sounds && !sounds.length ? say('library_empty') : null,
        ]}
        last={!sounds?.length}
        control={
          canPickFile && (
            <WButton
              secondary
              icon={UploadIcon}
              label={say('upload')}
              disabled={busy}
              onPress={() => then(upload())}
            />
          )
        }
      />
      {sounds?.map((s, i) => (
        <SettingRow
          key={s.name}
          last={i === sounds.length - 1}
          name={s.name}
          desc={carSizeText(s.size)}
          control={
            <View style={styles.buttons}>
              <WButton
                secondary
                label={say('preview')}
                onPress={() => preview(s.name)}
              />
              <WButton
                secondary
                danger
                label={say('delete')}
                disabled={busy}
                onPress={() => then(remove(s.name))}
              />
            </View>
          }
        />
      ))}
    </WCard>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
