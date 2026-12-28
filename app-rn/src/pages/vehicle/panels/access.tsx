// Shared: the dock's locks and tailgate.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { moveTrunk, sendKey, switchPower } from '../stores/commands';
import { ICON } from '../icons';
import { navigateTo } from '../stores/navigate';
import { Tile, Tiles } from '../parts';
import { lacksKey, useVehicle } from '../stores/vehicleStore';
import { say, vc } from './words';

export function Security() {
  const { muted, ...v } = useVehicle(
    useShallow(s => ({
      lockScope: s.lockScope,
      locked: s.locked,
      pending: s.pending,
      localKey: s.localKey,
      muted: lacksKey(s),
    })),
  );
  const whole = v.lockScope === 'vehicle';
  return (
    <Tiles>
      <Tile
        icon={ICON.lock}
        label={say('lock')}
        on={v.locked === true && whole}
        muted={muted}
        pending={v.pending.lock}
        onPress={() => sendKey('lock')}
      />
      <Tile
        icon={ICON.unlock}
        label={say('unlock')}
        on={v.locked === false && whole}
        muted={muted}
        pending={v.pending.unlock}
        onPress={() => sendKey('unlock')}
      />
      <Tile
        icon={ICON.proximity}
        label={say('remote_access_short')}
        title={tr('nav.remote_access')}
        onPress={() => navigateTo('proximity')}
      />
      <Tile
        icon={ICON.flash}
        label={say('flash')}
        muted={muted}
        pending={v.pending.flash}
        onPress={() => sendKey('flash')}
      />
      <Tile
        icon={ICON.find}
        label={vc('find_car_label')}
        muted={muted}
        pending={v.pending.find}
        onPress={() => sendKey('find')}
      />
      {v.localKey &&
        (['power_on', 'power_off'] as const).map(p => (
          <Tile
            key={p}
            icon={p === 'power_on' ? ICON.powerOn : ICON.powerOff}
            label={say(p)}
            pending={v.pending[p]}
            onPress={() => switchPower(p === 'power_on')}
          />
        ))}
    </Tiles>
  );
}

export function Trunk() {
  const pending = useVehicle(s => s.pending);
  return (
    <Tiles>
      <Tile
        icon={ICON.trunkOpen}
        label={say('open')}
        title={tr('dashboard.cmd_trunk_open')}
        pending={pending.trunkOpen}
        onPress={() => moveTrunk(true)}
      />
      <Tile
        icon={ICON.trunkClose}
        label={tr('common.close')}
        title={say('close_trunk')}
        pending={pending.trunkClose}
        onPress={() => moveTrunk(false)}
      />
    </Tiles>
  );
}
