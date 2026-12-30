// Shared: a clip's picture. The car may still be making it: asked again a few times before giving up.
import React, { useEffect, useRef, useState } from 'react';
import type { ImageStyle, StyleProp } from 'react-native';
import type { Clip } from '@api/endpoints/recordings';
import AuthImage from '@components/media/AuthImage';

const TRIES = 6;

export default function ClipPicture({
  clip,
  style,
  onMissing,
  onShown,
}: {
  clip: Pick<Clip, 'thumbnailUrl' | 'heroThumbnailUrl'>;
  style: StyleProp<ImageStyle>;
  /** There is none to show. */
  onMissing?: () => void;
  /** It is there (only the browser is told). */
  onShown?: () => void;
}) {
  const path = clip.heroThumbnailUrl ?? clip.thumbnailUrl;
  // Reused rows: another clip starts over in the same render.
  const [shown, setShown] = useState({ path, tries: 0, gone: false });
  if (shown.path !== path) setShown({ path, tries: 0, gone: false });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), [path]);
  if (!path || shown.gone) return null;
  const failed = (gone?: boolean) => {
    if (gone || shown.tries + 1 >= TRIES) {
      setShown(s => ({ ...s, gone: true }));
      onMissing?.();
      return;
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setShown(s => ({ ...s, tries: s.tries + 1 })),
      Math.min(5000, 800 * 1.5 ** shown.tries),
    );
  };
  return (
    <AuthImage
      key={`${path}#${shown.tries}`}
      path={path}
      resizeMode="cover"
      onShown={onShown}
      style={style}
      onError={failed}
    />
  );
}
