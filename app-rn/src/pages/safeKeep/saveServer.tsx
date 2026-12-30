// Shared: what the dialogs for a storage's address and sign-in have in common: storing it, then testing it.
import React from 'react';
import {
  safeKeepApi,
  type Storage,
  type StorageChange,
  type StorageType,
  type Trust,
} from '@api/endpoints/safeKeep';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import Note from '@components/feedback/Note';
import { sk } from '@features/safeKeep/safeKeepText';
import { loadSafeKeep, refusal, testStorage } from './safeKeepStore';

export const isWeb = (url: string) => /^https?:\/\//.test(url);

export const connectTitle = (type: string, d?: Storage) =>
  d
    ? sk('edit_connection_x', { name: d.name })
    : sk('connect_x', { name: sk(`p_${type}`) });
export const refuse = (key: string) => {
  showToast(sk(key), 'warn');
  return false;
};

/** The server's own mark, shown before it is trusted. */
function askTrust(d: Storage, trust: Trust) {
  const key = trust.hostKeySha256;
  return confirm({
    title: connectTitle(d.type, d),
    message: `${sk(
      !key
        ? 'cert_untrusted'
        : trust.changed
        ? 'hostkey_changed'
        : 'hostkey_confirm',
    )}\nSHA-256 ${key || trust.certSha256}`,
    confirmLabel: sk(key ? 'trust_key' : 'trust'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
}

/**
 * Stores it, then tests it. The form stays open when the car refuses. `d` is a storage that gets another connection: the
 * car tests that one before keeping it.
 */
export function saver(d?: Storage) {
  let id = '';
  const change = async (storage: StorageChange) => {
    const sure = await confirm({
      title: connectTitle(d!.type, d),
      message: sk('edit_connection_notice'),
      confirmLabel: sk('save_test'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!sure) return false;
    const body = { ...storage, id: d!.id };
    let r = await safeKeepApi.reconfigure(body);
    while (r.trust) {
      const { trust } = r;
      if (!(await askTrust(d!, trust))) return false;
      r = await safeKeepApi.reconfigure({ ...body, trust });
    }
    if (!r.success) showToast(refusal(r), 'error');
    return r.success;
  };
  return {
    async send(storage: StorageChange & { type: StorageType }) {
      if (d) return change(storage);
      const r = await safeKeepApi.addStorage(storage);
      if (!r.success) {
        showToast(refusal(r), 'error');
        return false;
      }
      id = r.id ?? '';
      return true;
    },
    async test(saved: boolean) {
      if (!saved) return;
      await loadSafeKeep();
      if (d) showToast(sk('saved'), 'success');
      else if (id) testStorage(id);
    },
  };
}

export const EditNote = ({ d }: { d?: Storage }) =>
  d ? <Note text={sk('edit_connection_notice')} /> : null;

/** NaN for anything that isn't one. */
export function portOf(text: string): number {
  const n = Number(text);
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : NaN;
}
