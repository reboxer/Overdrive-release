// Car: the parked check of the fixed map area on an Android Automotive cluster (AaosMapAreaCheck): the
// questions around the outline that OverDriveProjection draws.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import {
  projectionNative as app,
  type MapAreaId,
  type MapLayout,
} from '@platform/projectionNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Checkbox from '@components/forms/Checkbox';
import { alert, confirm, showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import { DialogButton } from '@components/dialog/dialogLook';

const say = (name: string, args: Record<string, string> = {}) =>
  tr(`projection.aaos_map_area_${name}`, args);
const tell = (name: string) =>
  alert({
    title: say('button'),
    message: say(name),
    closeLabel: tr('common.dialog_ok'),
  });

export async function openMapArea(): Promise<void> {
  const now = await app.mapArea();
  if (!now.available) return;
  if (!now.permission) return tell('permission');
  const word = (ok: boolean) => say(ok ? 'checked' : 'unchecked');
  const choice = await showDialog({
    title: say('button'),
    message: say('choose', {
      full: word(now.full),
      small: word(now.small),
      area: say(now.selected),
    }),
    wide: true,
    actions: [
      { id: 'change', label: say('change'), start: true },
      { id: 'small', label: say('small') },
      { id: 'full', label: say('full'), primary: true },
    ],
  });
  if (choice === 'change') return changeArea(now.selected);
  if (choice) await check(choice as MapLayout);
}

async function changeArea(selected: MapAreaId) {
  const id = await showDialog({
    title: say('change'),
    items: (['center', 'right'] as const).map(a => ({ id: a, label: say(a) })),
    selectedItem: selected,
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  });
  if (id !== 'center' && id !== 'right') return;
  app.selectMapArea(id);
  await openMapArea();
}

async function check(layout: MapLayout) {
  let result = await app.checkMapArea(layout, false);
  if (result === 'askOwner') {
    const parked = await confirm({
      title: say('manual_title'),
      message: say('manual_message'),
      confirmLabel: say('manual_confirm'),
      cancelLabel: tr('common.action_cancel'),
    });
    if (!parked) return;
    result = await app.checkMapArea(layout, true);
  }
  if (result === 'cancelled') return;
  if (result !== 'shown')
    return tell(result === 'map' ? 'map_required' : result);
  showDialog({
    title: say('result'),
    wide: true,
    content: <Answers onConfirm={() => app.confirmMapArea(layout)} />,
  });
}

function Answers({ onConfirm }: { onConfirm: () => void }) {
  const t = useTheme();
  const { close } = useDialogControl();
  const [seen, setSeen] = useState({ edges: false, gauges: false });
  return (
    <View>
      {(['edges', 'gauges'] as const).map(key => (
        <Pressable
          key={key}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: seen[key] }}
          onPress={() => setSeen({ ...seen, [key]: !seen[key] })}
          style={styles.answer}
        >
          <Checkbox checked={seen[key]} />
          <Text style={[m3.bodyLarge, styles.words, { color: t.onSurface }]}>
            {say(key)}
          </Text>
        </Pressable>
      ))}
      <View style={styles.buttons}>
        <DialogButton label={say('unconfirmed')} onPress={() => close(null)} />
        <DialogButton
          label={say('confirm')}
          primary
          disabled={!seen.edges || !seen.gauges}
          onPress={() => {
            onConfirm();
            close(null);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  answer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 56,
    paddingVertical: 8,
  },
  words: { flex: 1 },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 14 },
});
