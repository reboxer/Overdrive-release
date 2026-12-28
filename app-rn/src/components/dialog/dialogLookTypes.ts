// Shared: what each platform's dialog look provides to the host.
import type { TextStyle, ViewStyle } from 'react-native';

export interface DialogLook {
  /** The dialog's own surface: colour, radius, border. */
  frame: ViewStyle;
  /** A bottom sheet's surface (rounded top corners). */
  sheet: ViewStyle;
  /** Width of the dialog for this window size. */
  width: (window: { width: number; height: number }, wide: boolean) => number;
  scrim: string;
  /** An icon beside the title (iconStart). */
  accent: string;
  iconColor: string;
  /** Space inside the frame. */
  padding: number;
  title: TextStyle;
  /** Gap under the title. */
  titleGap: number;
  message: TextStyle;
  /** Gap between the body and the buttons. */
  actionsGap: number;
  /** Space under the buttons and to their right, when it differs from padding. */
  actionsBottom: number;
  actionsEnd: number;
}

export interface DialogButtonProps {
  label: string;
  primary?: boolean;
  danger?: boolean;
  /** The label in the error colour (the classic Reset data button). */
  errorLabel?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

export interface DialogItemProps {
  label: string;
  swatch?: string;
  /** undefined: a plain list row; true/false: a single-choice row with a radio button. */
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}
