// Shared: the car from above; the plain picture until the chosen one is drawn, or when it can't be.
import React from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useOnFocus } from '@hooks/useOnFocus';
import CarScene from '@components/car/CarScene';
import { topCar } from '@components/car/carPicture';

/** `draws`: this one also draws the picture, out of sight; one of them on the page is enough. */
export default function CarFromAbove({
  plain,
  draws,
}: {
  plain: ImageSourcePropType;
  draws?: boolean;
}) {
  const { set, picture, look } = topCar.use();
  return (
    <>
      <Image
        source={picture ? { uri: picture } : plain}
        resizeMode="contain"
        style={styles.picture}
      />
      {draws && <Asker />}
      {draws && set && (
        <View key={look} style={styles.hidden} pointerEvents="none">
          <CarScene picture="top" set={set} onState={topCar.hear} />
        </View>
      )}
    </>
  );
}

function Asker() {
  useOnFocus(() => {
    topCar.read();
  });
  return null;
}

const styles = StyleSheet.create({
  picture: { width: '100%', height: '100%' },
  hidden: { position: 'absolute', width: 144, height: 300, opacity: 0 },
});
