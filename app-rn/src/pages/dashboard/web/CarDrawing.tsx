// Browser: the car from above, with its doors, tyres, lock and lights (index.html glance car).
import React, { useEffect, useState } from 'react';
import { CORNERS, type Corner } from '@api/endpoints/vehicleControl';
import type { CarState } from '@api/endpoints/browserDashboard.web';
import {
  climateOn,
  doorLook,
  doorsFact,
  hoodOpen,
  trunkOpen,
  type Side,
  type TyreView,
} from './carGlance';
import { useDash } from './dashStore';
import type { DriveMode } from './driveState';
import { pressure, pressureUnit, type Units } from './format';

const DOORS: [Side, x: number, y: number][] = [
  ['lf', 27, 98],
  ['lr', 27, 148],
  ['rf', 118, 98],
  ['rr', 118, 148],
];
const TYRES: Record<Corner, [x: number, y: number, textX: number]> = {
  fl: [18, 46, 24],
  fr: [119, 46, 126],
  rl: [18, 186, 24],
  rr: [119, 186, 126],
};
const CUE_MS = 1900;

function Tyre({
  corner,
  view,
  units,
}: {
  corner: Corner;
  view: TyreView;
  units: Units;
}) {
  const [x, y, textX] = TYRES[corner];
  const front = corner[0] === 'f';
  return (
    <>
      <text
        className={`db-psi ${view.look}`}
        x={textX}
        y={front ? 25 : 240}
        textAnchor="middle"
      >
        {view.kPa === null ? '--' : pressure(view.kPa, units)}
        <tspan> {pressureUnit(units)}</tspan>
      </text>
      <text
        className="db-warmth"
        x={textX}
        y={front ? 42 : 255}
        textAnchor="middle"
      >
        {view.warmth}
      </text>
      <rect
        className={`db-tyre ${view.look}`}
        x={x}
        y={y}
        width="13"
        height="34"
        rx="5"
      />
    </>
  );
}

export default function CarDrawing({
  car,
  tyres,
  units,
  mode,
  onUnlock,
}: {
  car: CarState;
  tyres: Record<Corner, TyreView>;
  units: Units;
  mode: DriveMode;
  onUnlock: () => void;
}) {
  const cue = useDash(s => s.cue);
  const [seen, setSeen] = useState(cue?.id ?? 0);
  const answering = cue !== null && cue.id !== seen;
  useEffect(() => {
    if (!cue) return;
    const timer = setTimeout(() => setSeen(cue.id), CUE_MS);
    return () => clearTimeout(timer);
  }, [cue]);
  const overall = car.doors?.overall;
  const locked = overall === 1;
  const charging = mode === 'charging';
  return (
    <div
      className={`db-car is-${mode} ${climateOn(car) ? 'ac-on' : ''} ${
        answering ? 'flashing' : ''
      }`}
    >
      {answering && cue.find && (
        <>
          <span key={`a${cue.id}`} className="db-ripple" />
          <span key={`b${cue.id}`} className="db-ripple" />
        </>
      )}
      <svg viewBox="0 0 150 260">
        <defs>
          <linearGradient id="db-body" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--car-edge)" />
            <stop offset="0.5" stopColor="var(--car-mid)" />
            <stop offset="1" stopColor="var(--car-edge)" />
          </linearGradient>
          <linearGradient id="db-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--car-glass-a)" />
            <stop offset="1" stopColor="var(--car-glass-b)" />
          </linearGradient>
          <radialGradient id="db-glow">
            <stop offset="0" stopColor="var(--primary)" stopOpacity="0.3" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          className="db-car-glow"
          cx="75"
          cy="131"
          rx="86"
          ry="128"
          fill="url(#db-glow)"
        />
        {charging && (
          <>
            <path className="db-cable" d="M122 206C137 210 147 222 165 234" />
            <circle className="db-port-ring" cx="121" cy="206" r="4" />
          </>
        )}
        {CORNERS.map(c => (
          <Tyre key={c} corner={c} view={tyres[c]} units={units} />
        ))}
        <path
          className="db-car-body"
          fill="url(#db-body)"
          d="M75 12C51 12 37 24 35 50L31 92V196C31 228 47 248 75 248S119 228 119 196V92L115 50C113 24 99 12 75 12Z"
        />
        <path
          className={`db-car-glass ${hoodOpen(car) ? 'open' : ''}`}
          fill="url(#db-glass)"
          d="M48 62C58 54 92 54 102 62L98 88C84 82 66 82 52 88Z"
        />
        <path
          className={`db-car-glass ${trunkOpen(car) ? 'open' : ''}`}
          fill="url(#db-glass)"
          d="M52 202C66 208 84 208 98 202L102 222C92 230 58 230 48 222Z"
        />
        <rect
          x="46"
          y="98"
          width="58"
          height="96"
          rx="16"
          fill="var(--car-roof)"
          stroke="var(--car-line)"
        />
        {DOORS.map(([side, x, y]) => (
          <rect
            key={side}
            className={`db-car-door ${side} ${doorLook(car, side)}`}
            x={x}
            y={y}
            width="5"
            height="44"
            rx="2.5"
          />
        ))}
        <path className="db-light" d="M44 30Q52 20 64 17" />
        <path className="db-light" d="M106 30Q98 20 86 17" />
        <path className="db-light tail" d="M50 238Q75 246 100 238" />
        {charging && <circle cx="121" cy="206" r="3.5" fill="var(--primary)" />}
        <g
          className={`db-lock ${
            locked ? 'locked' : overall === 2 ? 'unlocked' : ''
          }`}
          transform="translate(75,142)"
          role={locked ? 'button' : 'img'}
          tabIndex={locked ? 0 : undefined}
          aria-label={doorsFact(car).text}
          onClick={locked ? onUnlock : undefined}
          onKeyDown={e => {
            if (!locked || (e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault();
            onUnlock();
          }}
        >
          <rect
            className="db-lock-hit"
            x="-20"
            y="-22"
            width="40"
            height="40"
            rx="8"
            fill="transparent"
          />
          <path className="db-shackle" d="M-4 -3v-3a4 4 0 0 1 8 0v3" />
          <rect
            className="db-lock-body"
            x="-7"
            y="-3"
            width="14"
            height="11"
            rx="2.5"
          />
        </g>
      </svg>
    </div>
  );
}
