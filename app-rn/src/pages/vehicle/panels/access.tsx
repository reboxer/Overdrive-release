// Shared: the dock's locks and tailgate.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { moveTrunk, sendKey, switchPower } from '../stores/commands';
import { navigateTo } from '../stores/navigate';
import { Tile, Tiles } from '../parts';
import { lacksKey, useVehicle } from '../stores/vehicleStore';
import { say, vc } from './words';
import { CompassFilledIcon, ProximityIcon } from '@components/icons/lineIcons';
import {
  DoorClosedIcon,
  DoorOpenIcon,
  LockIcon,
  LockOpenIcon,
  PowerIcon,
  PowerOffIcon,
  ZapIcon,
} from '@components/icons/lucide';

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
        icon={LockIcon}
        label={say('lock')}
        on={v.locked === true && whole}
        muted={muted}
        pending={v.pending.lock}
        onPress={() => sendKey('lock')}
      />
      <Tile
        icon={LockOpenIcon}
        label={say('unlock')}
        on={v.locked === false && whole}
        muted={muted}
        pending={v.pending.unlock}
        onPress={() => sendKey('unlock')}
      />
      <Tile
        icon={ProximityIcon}
        label={say('remote_access_short')}
        title={tr('nav.remote_access')}
        onPress={() => navigateTo('proximity')}
      />
      <Tile
        icon={ZapIcon}
        label={say('flash')}
        muted={muted}
        pending={v.pending.flash}
        onPress={() => sendKey('flash')}
      />
      <Tile
        icon={CompassFilledIcon}
        label={vc('find_car_label')}
        muted={muted}
        pending={v.pending.find}
        onPress={() => sendKey('find')}
      />
      {v.localKey &&
        (['power_on', 'power_off'] as const).map(p => (
          <Tile
            key={p}
            icon={p === 'power_on' ? PowerIcon : PowerOffIcon}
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
        icon={DoorOpenIcon}
        label={say('open')}
        title={tr('dashboard.cmd_trunk_open')}
        pending={pending.trunkOpen}
        onPress={() => moveTrunk(true)}
      />
      <Tile
        icon={DoorClosedIcon}
        label={tr('common.close')}
        title={say('close_trunk')}
        pending={pending.trunkClose}
        onPress={() => moveTrunk(false)}
      />
    </Tiles>
  );
}
