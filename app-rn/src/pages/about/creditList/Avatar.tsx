// Shared: a person's round avatar: their GitHub picture, or a coloured initial when there is none
// or it fails to load. A medal adds a ring (and a star for the Hall of Fame).
import React, { useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const PALETTE = [
  '#6366F1',
  '#EC4899',
  '#14B8A6',
  '#F59E0B',
  '#8B5CF6',
  '#06B6D4',
  '#EF4444',
  '#22C55E',
];

/** Same colour for the same name as the app: Java's String.hashCode, then floorMod (car) or abs (web). */
function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  const n = PALETTE.length;
  const i = Platform.OS === 'web' ? Math.abs(h) % n : ((h % n) + n) % n;
  return PALETTE[i];
}

/** Dark or light initial, whichever reads at 4.5:1 on the avatar colour. */
function avatarInk(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? '#10161A' : '#fff';
}

function initialOf(name: string): string {
  const m = name.match(/[A-Za-z0-9]/);
  if (m) return m[0].toUpperCase();
  const cp = Array.from(name)[0];
  return cp ? cp.toUpperCase() : '?';
}

interface Props {
  name: string;
  github?: string;
  size?: number;
  /** Medal ring colour. */
  ring?: string | null;
  /** Hall of Fame star in the corner. */
  star?: boolean;
  /** The card colour behind the avatar (the gap inside the ring, the star's edge). */
  surface: string;
}

export default function Avatar({
  name,
  github,
  size = 36,
  ring,
  star,
  surface,
}: Props) {
  const [failed, setFailed] = useState(false);
  const bg = avatarColor(name);
  const showImage = !!github && !failed;
  return (
    <View style={{ width: size, height: size }}>
      {ring && (
        <View
          style={[
            styles.ring,
            {
              borderColor: ring,
              top: -3.5,
              left: -3.5,
              width: size + 7,
              height: size + 7,
              borderRadius: (size + 7) / 2,
            },
          ]}
        />
      )}
      {showImage ? (
        <Image
          source={{
            uri: `https://github.com/${encodeURIComponent(
              github!,
            )}.png?size=72`,
          }}
          onError={() => setFailed(true)}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <View
          style={[
            styles.initial,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: bg,
            },
          ]}
        >
          <Text
            style={[
              styles.initialText,
              { color: avatarInk(bg), fontSize: size * 0.42 },
            ]}
          >
            {initialOf(name)}
          </Text>
        </View>
      )}
      {star && ring && (
        <View style={styles.star}>
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Path
              d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"
              fill={ring}
              stroke={surface}
              strokeWidth={5}
              strokeLinejoin="round"
            />
            <Path
              d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"
              fill={ring}
            />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', borderWidth: 1.5 },
  initial: { alignItems: 'center', justifyContent: 'center' },
  initialText: { fontWeight: '700' },
  star: { position: 'absolute', right: -6, bottom: -6 },
});
