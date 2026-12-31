// Shared: every dialog in the app goes through showDialog(). One <DialogHost /> at the app root draws them;
// the frame and buttons follow each platform's look (dialogLook), the caller only says what the dialog holds.
import type React from 'react';
import type { IconName } from '@components/icons/Icon';

export interface DialogAction {
  id: string;
  label: string;
  /** The filled main button. Every other action is the neutral one. */
  primary?: boolean;
  /** A destructive main button. */
  danger?: boolean;
  /** The label in the error colour (the classic Reset data button). */
  errorLabel?: boolean;
  disabled?: boolean;
  /** At the start of the button row, away from the others (setNeutralButton). */
  start?: boolean;
  /**
   * Runs before the dialog closes. Returning false keeps it open (a failed check); the buttons stay locked
   * while a returned Promise runs.
   */
  onPress?: () => boolean | void | Promise<boolean | void>;
}

export interface DialogItem {
  id: string;
  label: string;
  /** A colour shown after the label. */
  swatch?: string;
}

export interface DialogOptions {
  /** The hero icon above a centred title (setIcon). */
  icon?: IconName;
  /** The icon beside a start-aligned title instead (Theme.Overdrive.M3.Dialog). */
  iconStart?: boolean;
  title?: string;
  message?: string;
  /** Anything else the dialog shows, under the message. */
  content?: React.ReactNode;
  /** A tappable list (the classic setItems / setSingleChoiceItems): a tap closes with the item's id. */
  items?: DialogItem[];
  /** With items: the selected one gets a radio button, as in a single-choice list. */
  selectedItem?: string;
  actions?: DialogAction[];
  /** Back and a tap outside close it with null. Default true. */
  dismissable?: boolean;
  /** The wider frame of the classic custom-view dialogs. */
  wide?: boolean;
  /** content fills the frame edge to edge, from the top (a classic dialog drawn by its own layout). */
  bleed?: boolean;
  /** An M3 bottom sheet instead: only content, at the bottom edge, at most 640 wide. */
  sheet?: boolean;
  /** An M3 side sheet instead: only content, along the end edge, as wide as this. */
  side?: number;
  /** Only content, in a centred frame this share of the window wide: for a dialog with its own scrolling part. */
  share?: number;
  /** Only content, in a frame this wide near the top, so it stays in place as its list grows and shrinks. */
  top?: number;
  /** Only content, over the whole window without a frame, on a scrim of this colour. Only Back closes it. */
  full?: string;
  /** Back closes it, a tap outside doesn't. */
  backOnly?: boolean;
}

export interface OpenDialog extends DialogOptions {
  key: number;
  resolve: (id: string | null) => void;
}

let stack: OpenDialog[] = [];
let nextKey = 1;
const listeners = new Set<(s: OpenDialog[]) => void>();

function publish() {
  listeners.forEach(l => l(stack));
}

/** A dialog its opener can close too, such as one shown while something runs. */
export function openDialog(opts: DialogOptions): {
  /** The pressed action's or item's id, or null when it was dismissed. */
  closed: Promise<string | null>;
  close: () => void;
  /** Changes what it was opened with. */
  update: (change: Partial<DialogOptions>) => void;
} {
  const key = nextKey++;
  const closed = new Promise<string | null>(resolve => {
    stack = [...stack, { ...opts, key, resolve }];
    publish();
  });
  return {
    closed,
    close: () => closeDialog(key, null),
    update: change => {
      stack = stack.map(d => (d.key === key ? { ...d, ...change } : d));
      publish();
    },
  };
}

/** Opens a dialog; resolves with the pressed action's or item's id, or null when it was dismissed. */
export function showDialog(opts: DialogOptions): Promise<string | null> {
  return openDialog(opts).closed;
}

/** Closes one open dialog (the host and dialog content call this). */
export function closeDialog(key: number, id: string | null) {
  const d = stack.find(x => x.key === key);
  if (!d) return;
  stack = stack.filter(x => x.key !== key);
  publish();
  d.resolve(id);
}

export const dialogOpen = () => stack.length > 0;

export function subscribeDialogs(l: (s: OpenDialog[]) => void): () => void {
  listeners.add(l);
  l(stack);
  return () => {
    listeners.delete(l);
  };
}

/** A two-button question; true when the main button was pressed. */
export async function confirm(opts: {
  title?: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  dismissable?: boolean;
}): Promise<boolean> {
  const id = await showDialog({
    title: opts.title,
    message: opts.message,
    dismissable: opts.dismissable,
    actions: [
      { id: 'cancel', label: opts.cancelLabel },
      {
        id: 'ok',
        label: opts.confirmLabel,
        primary: true,
        danger: opts.danger,
      },
    ],
  });
  return id === 'ok';
}

/** A message with one button. */
export async function alert(opts: {
  /** Beside the title. */
  icon?: IconName;
  title?: string;
  message?: string;
  closeLabel: string;
}): Promise<void> {
  await showDialog({
    icon: opts.icon,
    iconStart: true,
    title: opts.title,
    message: opts.message,
    actions: [{ id: 'close', label: opts.closeLabel, primary: true }],
  });
}
