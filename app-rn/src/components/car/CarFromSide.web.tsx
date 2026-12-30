// Browser: the chosen car from the side in its own paint; the stock picture until that is drawn.
import React from 'react';
import { Image, StyleSheet, View, type ImageStyle } from 'react-native';
import AuthImage from '@components/media/AuthImage';
import { useOnFocus } from '@hooks/useOnFocus';
import { useWebLayout } from '@hooks/useWebLayout';
import CarScene from './CarScene';
import { sideCar } from './carPicture';

export default function CarFromSide({
  style,
  ...stock
}: React.ComponentProps<typeof AuthImage>) {
  const { picture, set, look } = sideCar.use();
  // The full sidebar shows the same picture, and draws it.
  const draws = useWebLayout() !== 'wide';
  useOnFocus(() => {
    sideCar.read();
  });
  return (
    <>
      {picture ? (
        <Image
          source={{ uri: picture }}
          resizeMode="contain"
          style={style as ImageStyle}
        />
      ) : (
        <AuthImage {...stock} style={style} />
      )}
      {draws && set && (
        <View key={look} style={styles.hidden} pointerEvents="none">
          <CarScene picture="side" set={set} onState={sideCar.hear} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 210, height: 138, opacity: 0 },
});
