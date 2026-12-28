// Shared: short messages at the bottom of the page. react-hot-toast keeps and times them, components/toast draws them.
import React from 'react';
import { toast } from 'react-hot-toast/headless';
import ToastDot, { type ToastKind } from '@components/toast/ToastDot';
import { showAway } from './toastAway';

export function showToast(text: string, kind: ToastKind = 'info'): void {
  if (!text || showAway(text)) return;
  toast(text, { icon: <ToastDot kind={kind} /> });
}
