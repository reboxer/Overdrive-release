// Car: widgets are designed in a browser; this says where.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import TabbedPage from '@components/layout/TabbedPage';
import { useWebTokens } from '@theme/webTokens';
import WCard from '@components/cards/WCard';

export default function WidgetBuilderScreen() {
  const t = useWebTokens();
  return (
    <TabbedPage header={null}>
      <WCard style={styles.card}>
        <View style={styles.notice}>
          <Text
            style={[
              styles.title,
              { color: t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {tr('widgetBuilder.car_notice_title')}
          </Text>
          <Text
            style={[
              styles.text,
              { color: t.onSurfaceVariant, fontSize: sizes.fs.body },
            ]}
          >
            {tr('widgetBuilder.car_notice_body')}
          </Text>
        </View>
      </WCard>
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 640, alignSelf: 'center', marginTop: 32 },
  notice: { gap: 8, paddingVertical: 24 },
  title: { fontWeight: '600', textAlign: 'center' },
  text: { textAlign: 'center' },
});
