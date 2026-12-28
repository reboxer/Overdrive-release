// Browser: the Widgets page header's way to the Dashboard Builder.
import React from 'react';
import { useNavigation } from '@react-navigation/native';
import { tr } from '@i18n/useT';
import WButton from '@components/buttons/WButton';

export default function DashboardBuilderLink() {
  const navigation = useNavigation();
  return (
    <WButton
      secondary
      label={tr('dashboardBuilder.nav')}
      onPress={() => navigation.navigate(...(['dashboardBuilder'] as never))}
    />
  );
}
