// Shared: Proximity's Simple page: one switch with what it is doing, who opens the car, and what happens then.
import React, { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BigCard, BigRow, FixRow, MainRow } from '@components/rows/BigRows';
import { useUiMode } from '@hooks/uiMode';
import { MAX_PHONES, sameAddress, say, supports } from '../proximityDraft';
import { readDevices, refreshProximity, useProximity } from '../proximityStore';
import { useProximityLive } from '../useProximityLive';
import {
  FIX,
  simpleKey,
  simpleLock,
  simpleMaster,
  simplePhone,
  simpleUnlock,
} from './actions';
import { factsOf, lockNote, phoneLabel, savedPhones } from './facts';
import { simpleState } from './state';
import {
  KeyIcon,
  LockIcon,
  LockOpenIcon,
  PlusIcon,
  SmartphoneIcon,
} from '@components/icons/lucide';

function AddPhone({ locked, first }: { locked: boolean; first: boolean }) {
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const { status, devices, failed } = useProximity(
    useShallow(s => ({
      status: s.status,
      devices: s.devices,
      failed: s.devicesError,
    })),
  );
  const mine = status ? savedPhones(status) : [];
  const free = (devices ?? []).filter(
    d => d.address && !mine.some(p => sameAddress(p.address, d.address)),
  );
  const toggle = async () => {
    setOpen(!open);
    if (open) return;
    setChecking(true);
    await readDevices();
    setChecking(false);
  };
  const note = checking
    ? say('simple_checking')
    : failed || (free.length ? '' : say('simple_pair_first'));
  return (
    <>
      <BigRow
        first={first}
        icon={PlusIcon}
        name={say('simple_add_phone')}
        expanded={open}
        disabled={locked}
        onPress={toggle}
      />
      {open && !!note && <BigRow sub name={note} />}
      {open &&
        !note &&
        free.map(d => (
          <BigRow
            key={d.address}
            sub
            action
            disabled={locked}
            name={phoneLabel(
              { ...d, name: d.name || say('paired_device') },
              free,
            )}
            onPress={() => {
              setOpen(false);
              simplePhone(d, true);
            }}
          />
        ))}
    </>
  );
}

export default function SimpleCards() {
  const live = useProximityLive(true);
  const advanced = useUiMode(s => s.advanced);
  const x = useProximity(
    useShallow(s => ({
      page: s.page,
      status: s.status,
      devices: s.devices,
      receivedAt: s.receivedAt,
      failures: s.failures,
      offline: s.offline,
      reason: s.reason,
      saving: s.saving,
      reading: s.reading,
      stopped: s.stopped,
      staleSince: s.staleSince,
      refreshing: s.refreshing,
    })),
  );
  /** A tapped switch stays as tapped until the car answered. */
  const [tapped, setTapped] = useState<{ id: string; on: boolean } | null>(
    null,
  );
  const unreachable = x.offline || x.failures > 1 || x.page === 'error';
  const { status } = x;
  const f = status && factsOf(status, x.devices, x.receivedAt, x.failures > 0);
  const view = simpleState({
    ...x,
    f,
    unreachable,
    now: live?.now ?? Date.now(),
  });
  const locked = !f || x.saving || unreachable;
  const toggle = (
    id: string,
    value: boolean,
    work: (on: boolean) => Promise<void>,
    off = false,
  ) => ({
    value: tapped?.id === id ? tapped.on : value,
    disabled: locked || off,
    onChange: async (on: boolean) => {
      setTapped({ id, on });
      await work(on);
      setTapped(null);
    },
  });
  const { fix } = view;
  // Advanced can also start detection alone, as the classic page does.
  const cannotStart =
    !!f && !f.on && (!f.source || (!advanced && (f.unavailable || !f.acts)));
  const lit = !!view.fault || (!!f && !locked && f.live && !f.unavailable);
  const phones = status ? savedPhones(status) : [];
  const hasPhones = supports(status, 'bluetooth');
  const canAdd = hasPhones && phones.length < MAX_PHONES;
  const hasKey =
    supports(status, 'keyFob') || status?.config?.keyFobEnabled === true;
  return (
    <>
      <BigCard on={lit}>
        <MainRow
          icon={LockIcon}
          name={say('simple_title')}
          state={view.line}
          on={lit}
          fault={view.fault}
          toggle={toggle('master', !!f?.on, simpleMaster, cannotStart)}
        />
        {(!!view.text || !!view.button) && (
          <FixRow
            text={view.text ?? ''}
            button={view.button}
            disabled={x.saving || x.refreshing}
            onPress={() => {
              if (fix) (fix === 'refresh' ? refreshProximity : FIX[fix])();
            }}
          />
        )}
      </BigCard>
      {status && f && !f.unavailable && (
        <>
          <BigCard>
            {hasPhones &&
              phones.map((p, i) => (
                <BigRow
                  key={p.address}
                  first={i === 0}
                  icon={SmartphoneIcon}
                  name={phoneLabel(p, phones)}
                  toggle={toggle(p.address, !!p.enabled, on =>
                    simplePhone(p, on),
                  )}
                />
              ))}
            {canAdd && <AddPhone locked={locked} first={!phones.length} />}
            {hasKey && (
              <BigRow
                first={!hasPhones}
                icon={KeyIcon}
                name={say('simple_key')}
                note={say('simple_key_desc')}
                toggle={toggle(
                  'key',
                  status.config?.keyFobEnabled === true,
                  simpleKey,
                  // Off would also take the "locked inside" warning away.
                  f.keyInside,
                )}
              />
            )}
          </BigCard>
          <BigCard>
            <BigRow
              first
              icon={LockOpenIcon}
              name={say('simple_unlock')}
              toggle={toggle('unlock', f.unlock, simpleUnlock)}
            />
            {(!f.keyOnly || f.keyCanLock) && (
              <BigRow
                icon={LockIcon}
                name={say('simple_lock')}
                note={lockNote(status, f)}
                toggle={toggle('lock', f.lock, simpleLock)}
              />
            )}
          </BigCard>
        </>
      )}
    </>
  );
}
