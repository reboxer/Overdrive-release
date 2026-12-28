// Shared: a checkbox's box; the row around it takes the tap.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { CheckIcon } from '@components/icons/lucide';

export default function Checkbox({ checked }: { checked: boolean }) {
  const t = useWebTokens();
  return (
    <View
      style={[
        styles.box,
        checked
          ? { backgroundColor: t.primary, borderColor: t.primary }
          : { borderColor: t.outline },
      ]}
    >
      {checked && (
        <LineIcon
          icon={CheckIcon}
          size={12}
          color={t.onPrimary}
          strokeWidth={3}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 4,
  },
});
