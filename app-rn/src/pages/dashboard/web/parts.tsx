// Browser: the small pieces the Dashboard's cards share.
import React, { useEffect, useRef, useState } from 'react';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { clamp } from '@lib/values';
import { FuelIcon, LockIcon, ZapIcon } from '@components/icons/lucide';

export const ICON = {
  lock: LockIcon,
  bolt: ZapIcon,
  fuel: FuelIcon,
};

/** A line icon in the colour of the text around it. */
export const Ico = ({ d, size }: { d: LineArt; size: number }) => (
  <LineIcon icon={d} size={size} color="currentColor" />
);

const PLAIN = /^\d+(\.\d+)?$/;

/** Counts from the last number to the new one. */
function Counted({ to }: { to: string }) {
  const [shown, setShown] = useState(to);
  const now = useRef(to);
  useEffect(() => {
    const show = (v: string) => {
      now.current = v;
      setShown(v);
    };
    const from = now.current;
    if (from === to) return;
    if (
      !PLAIN.test(from) ||
      !PLAIN.test(to) ||
      document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return show(to);
    const decimals = (to.split('.')[1] ?? '').length;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(at) {
      const p = Math.min(1, Math.max(0, at - start) / 600);
      const v = +from + (+to - +from) * (1 - (1 - p) ** 3);
      show(p < 1 ? v.toFixed(decimals) : to);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{shown}</>;
}

/** A value with its units set smaller: "72%", "3h 5m", "58% · 640 km". */
export function Figure({ text, count }: { text: string; count?: boolean }) {
  if (!/^[~+]?\d/.test(text)) return <>{text}</>;
  return (
    <>
      {(text.match(/[~+]?\d[\d.,\s]*|[^\d]+/g) ?? [text]).map((part, i) => {
        if (!/\d/.test(part))
          return (
            <small key={i} className="db-unit">
              {part.trim()}
              {/\s$/.test(part) && ' '}
            </small>
          );
        const number = part.trim();
        return (
          <React.Fragment key={i}>
            {i > 0 && ' '}
            {count ? <Counted to={number} /> : number}
          </React.Fragment>
        );
      })}
    </>
  );
}

/** A bar filled to `percent`. */
export const Bar = ({
  percent,
  className = '',
}: {
  percent: number;
  className?: string;
}) => (
  <div className={`db-bar ${className}`} aria-hidden>
    <i style={{ width: `${clamp(percent, 0, 100)}%` }} />
  </div>
);

export function CardHead({
  kicker,
  title,
  start,
  end,
}: {
  kicker: string;
  title: string;
  start?: React.ReactNode;
  end?: React.ReactNode;
}) {
  return (
    <div className="db-head">
      {start}
      <div>
        <span className="db-kicker">{kicker}</span>
        <h2>{title}</h2>
      </div>
      {end}
    </div>
  );
}
