// Browser: the quick controls: six keys, then one row of pills that unfolds.
import React, { useLayoutEffect, useRef, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { getQuickControls } from '@api/endpoints/keymap';
import { getRemotePaths } from '@api/endpoints/quickControls';
import { tr } from '@i18n/useT';
import { useRead } from '@hooks/useRead';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { send, useDash } from './dashStore';
import { ICON, Ico } from './parts';
import {
  LockOpenIcon,
  PowerIcon,
  PowerOffIcon,
  RotateCwIcon,
  RouteIcon,
  SquareLetterPIcon,
  VideoIcon,
  ZapIcon,
} from '@components/icons/lucide';
import type { LineArt } from '@components/icons/LineIcon';

const TRUNK =
  '<path d="M21 16V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"/>';
interface Key {
  id: string;
  icon: LineArt;
  path: string;
  body?: object;
}
const KEYS: Key[] = [
  { id: 'lock', icon: ICON.lock, path: '/api/vehicle/lock' },
  {
    id: 'flash',
    icon: ZapIcon,
    path: '/api/vehicle/flash',
  },
  {
    id: 'find',
    icon: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M11 8v3l2 2"/>',
    path: '/api/vehicle/find-car',
  },
  {
    id: 'unlock',
    icon: LockOpenIcon,
    path: '/api/vehicle/unlock',
  },
  {
    id: 'trunk_open',
    icon: `${TRUNK}<path d="M12 14V9"/><path d="m9 11 3-3 3 3"/>`,
    path: '/api/vehicle/trunk',
    body: { action: 'open' },
  },
  {
    id: 'trunk_close',
    icon: `${TRUNK}<path d="M12 9v5"/><path d="m9 12 3 3 3-3"/>`,
    path: '/api/vehicle/trunk',
    body: { action: 'close' },
  },
];
const POWER = {
  on: PowerIcon,
  off: PowerOffIcon,
};
const PAGES = [
  {
    route: 'live',
    icon: '<path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 12a9 9 0 0 0 8 8"/><circle cx="2" cy="12" r="2"/>',
  },
  {
    route: 'recordings',
    icon: VideoIcon,
  },
  {
    route: 'trips',
    icon: RouteIcon,
  },
  {
    route: 'parking',
    icon: SquareLetterPIcon,
  },
];
const LISTS_MS = 60000;

function CommandKey({
  id,
  icon,
  label,
  look = '',
  title,
  onClick,
}: {
  id: string;
  icon?: LineArt;
  label: string;
  look?: string;
  title?: string;
  onClick: () => void;
}) {
  const pending = useDash(s => !!s.pending[id]);
  return (
    <button
      type="button"
      className={`db-key ${look} ${pending ? 'pending' : ''}`}
      aria-busy={pending}
      title={title}
      onClick={pending ? undefined : onClick}
    >
      {icon && (
        <i>
          <Ico d={icon} size={look.includes('big') ? 26 : 20} />
        </i>
      )}
      <span>{label}</span>
    </button>
  );
}

/** A second tap of a double tap must not answer the question the first one opened. */
function ignoreTapsBriefly() {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  document.addEventListener('click', stop, true);
  setTimeout(() => document.removeEventListener('click', stop, true), 450);
}

async function switchPower(on: boolean) {
  const key = on ? 'power_on' : 'power_off';
  ignoreTapsBriefly();
  const sure = await confirmDialog({
    title: tr(`vehicle.${key}_confirm`),
    body: tr(`vehicle.${key}_confirm_body`),
    confirmLabel: tr(`vehicle.${key}`),
    cancelLabel: tr('common.cancel'),
    danger: !on,
  });
  if (sure) send(key, `/api/vehicle/${on ? 'power-on' : 'power-off'}`);
}

async function reboot() {
  ignoreTapsBriefly();
  const sure = await confirmDialog({
    title: tr('vehicle.ivi_reboot_confirm_title'),
    body: tr('vehicle.ivi_reboot_confirm_body'),
    confirmLabel: tr('vehicle.ivi_reboot'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (sure)
    send(
      'reboot',
      '/api/system/ivi-reboot',
      { confirm: 'REBOOT' },
      {
        sent: 'vehicle.ivi_reboot_requested',
        failed: 'vehicle.ivi_reboot_failed',
      },
    );
}

/** The pills fold to one row while they don't fit in it. */
function Pills({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const pills = [...el.querySelectorAll<HTMLElement>('.pill')];
      setOverflows(
        pills.some(p => p.offsetTop > (pills[0]?.offsetTop ?? 0) + 4),
      );
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [children]);
  const more = overflows || open;
  return (
    <div ref={box} className={`db-pills ${overflows && !open ? 'folded' : ''}`}>
      {children}
      {more && (
        <button
          type="button"
          className="db-more"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {tr(open ? 'common.less' : 'common.more')}
        </button>
      )}
    </div>
  );
}

export default function Commands() {
  const navigation = useNavigation();
  const { data: own } = useRead(['quickControls'], getQuickControls, {
    every: LISTS_MS,
  });
  const { data: paths } = useRead(['remotePaths'], getRemotePaths, {
    every: LISTS_MS,
  });
  const canReboot = useDash(
    s => s.car.iviRebootAvailable === true || s.car.dilink5 === true,
  );
  return (
    <>
      <div className="db-keys">
        {KEYS.map(k => (
          <CommandKey
            key={k.id}
            id={k.id}
            icon={k.icon}
            label={tr(`dashboard.cmd_${k.id}`)}
            look={k.id === 'lock' ? 'big main' : k.id === 'unlock' ? 'big' : ''}
            onClick={() => send(k.id, k.path, k.body)}
          />
        ))}
      </div>
      <Pills>
        {paths?.localKey && (
          <>
            <CommandKey
              id="power_on"
              look="pill"
              icon={POWER.on}
              label={tr('vehicle.power_on')}
              onClick={() => switchPower(true)}
            />
            <CommandKey
              id="power_off"
              look="pill"
              icon={POWER.off}
              label={tr('vehicle.power_off')}
              onClick={() => switchPower(false)}
            />
          </>
        )}
        {canReboot && (
          <CommandKey
            id="reboot"
            look="pill"
            icon={RotateCwIcon}
            label={tr('vehicle.ivi_reboot')}
            title={tr('vehicle.ivi_reboot_title')}
            onClick={reboot}
          />
        )}
        {own?.map(b => (
          <CommandKey
            key={b.id}
            id={`own:${b.id}`}
            look="pill"
            label={b.label || b.id}
            onClick={() =>
              send(
                `own:${b.id}`,
                `/api/quick-controls/fire/${encodeURIComponent(b.id)}`,
              )
            }
          />
        ))}
        {PAGES.map(p => (
          <CommandKey
            key={p.route}
            id={p.route}
            look="pill"
            icon={p.icon}
            label={tr(`dashboard.cmd_${p.route}`)}
            onClick={() => navigation.navigate(p.route as never)}
          />
        ))}
      </Pills>
    </>
  );
}
