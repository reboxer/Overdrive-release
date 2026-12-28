// Shared: a block that stands for what is still loading. The page gives its size and colour.
import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Loop from '@components/motion/Loop';
import { SKELETON } from '@components/motion/motion';

export default function Skeleton({ style }: { style: StyleProp<ViewStyle> }) {
  return <Loop style={style} motion={SKELETON} />;
}
