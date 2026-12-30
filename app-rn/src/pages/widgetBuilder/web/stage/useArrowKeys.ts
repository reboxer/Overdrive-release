// Browser: the arrow keys move the selected layer, ten at a time with Shift.
import { useEffect } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { shiftLayer } from '../actions';
import { useBuilder } from '../builderStore';
import { TYPES } from '../engine/layerTypes';

const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Fields, sliders and dialogs have their own use for the arrows. */
const isTaken = (on: HTMLElement) =>
  on.closest('input, textarea, [role="slider"], [role="dialog"]') ||
  document.querySelector('[aria-modal="true"]');

export function useArrowKeys(): void {
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const press = (e: KeyboardEvent) => {
      // Tabs move between themselves with the arrows.
      if (e.defaultPrevented) return;
      const { doc, selected } = useBuilder.getState();
      const layer = doc.layers[selected];
      const arrow = ARROWS[e.key];
      if (!arrow || !layer || !TYPES[layer.type]) return;
      if (isTaken(e.target as HTMLElement)) return;
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      shiftLayer(layer, arrow[0] * step, arrow[1] * step);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [focused]);
}
