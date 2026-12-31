// Car: the older declarative dialog API, now drawn by the shared dialog host (components/dialog) so every dialog
// has the classic look. The last of several buttons is the filled main one.
import React from 'react';
import { Text } from 'react-native';
import { DialogView } from './DialogHost';
import type { IconName } from '@components/icons/Icon';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';

interface DialogButton {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

interface Props {
  visible: boolean;
  title: string;
  icon?: IconName;
  onCancel: () => void;
  busy?: boolean;
  /** Start to end: usually Cancel, then the confirm action. */
  buttons: DialogButton[];
  /** 600 or more uses the wide frame of the classic custom-view dialogs. */
  width?: number;
  children?: React.ReactNode;
}

export default function M3Dialog({
  visible,
  title,
  icon,
  onCancel,
  busy,
  buttons,
  width = 560,
  children,
}: Props) {
  return (
    <DialogView
      visible={visible}
      onDismiss={onCancel}
      busy={busy}
      title={title}
      icon={icon}
      wide={width >= 600}
      content={children}
      actions={buttons.map((b, i) => ({
        id: String(i),
        label: b.label,
        disabled: b.disabled,
        primary: buttons.length > 1 && i === buttons.length - 1,
        onPress: b.onPress,
      }))}
    />
  );
}

/** Body text in a dialog (BodyMedium, onSurfaceVariant). */
export function DialogText({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <Text style={[m3.bodyMedium, { color: t.onSurfaceVariant }]}>
      {children}
    </Text>
  );
}
