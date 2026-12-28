// Browser: the order of the Dashboard's cards, dragged by their grip and remembered in this browser.
import { useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as Down } from 'react';
import { remember, remembered } from '@platform/storage.web';

const CARDS = ['commands', 'charging', 'location', 'info'] as const;
export type CardId = (typeof CARDS)[number];

/** The classic page's key, so an order made there stays. */
const KEY = 'overdrive.dashboard.cardOrder';

function savedOrder(): CardId[] {
  let saved: unknown;
  try {
    saved = JSON.parse(remembered(KEY) ?? 'null');
  } catch {
    saved = null;
  }
  const known = (Array.isArray(saved) ? saved : []).filter(
    (id, i, all): id is CardId => CARDS.includes(id) && all.indexOf(id) === i,
  );
  return [...CARDS.filter(id => !known.includes(id)), ...known];
}

interface Drag {
  id: CardId;
  order: CardId[];
  /** Within the grid. */
  left: number;
  top: number;
  width: number;
  height: number;
}

export function useCardOrder() {
  const [order, setOrder] = useState(savedOrder);
  const [drag, setDrag] = useState<Drag | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const cards = useRef<Partial<Record<CardId, HTMLElement | null>>>({});

  const start = (id: CardId) => (e: Down) => {
    const el = cards.current[id];
    if (e.button !== 0 || drag || !el || !grid.current) return;
    e.preventDefault();
    const { pointerId } = e;
    const box = el.getBoundingClientRect();
    const grab = { x: e.clientX - box.left, y: e.clientY - box.top };
    let now: Drag;
    const show = (x: number, y: number, next: CardId[]) => {
      const g = grid.current!.getBoundingClientRect();
      now = {
        id,
        order: next,
        left: x - grab.x - g.left,
        top: y - grab.y - g.top,
        width: box.width,
        height: box.height,
      };
      setDrag(now);
    };
    show(e.clientX, e.clientY, order);

    /** Beside the card whose middle is nearest. */
    const placed = (x: number, y: number): CardId[] => {
      const others = now.order.filter(c => c !== id);
      let best = { d: Infinity, at: 0 };
      others.forEach((c, i) => {
        const r = cards.current[c]!.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        const before = y < cy || (y - cy < r.height / 2 && x < cx);
        if (d < best.d) best = { d, at: before ? i : i + 1 };
      });
      return [...others.slice(0, best.at), id, ...others.slice(best.at)];
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      show(ev.clientX, ev.clientY, placed(ev.clientX, ev.clientY));
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setDrag(null);
      setOrder(now.order);
      remember(KEY, JSON.stringify(now.order));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  /** While dragging, cards move by CSS order alone: moving the held element would end the drag. */
  const place = (id: CardId): CSSProperties => {
    if (!drag) return {};
    if (drag.id !== id) return { order: drag.order.indexOf(id) + 1 };
    const { left, top, width, height } = drag;
    return { left, top, width, height };
  };
  return { order, drag, grid, cards, start, place };
}
