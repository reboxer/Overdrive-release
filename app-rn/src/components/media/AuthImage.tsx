// Shared: an image from the car API that needs the session token (the car sends it as a header;
// the browser fetches it and shows a blob URL).
import React, { useEffect, useState } from 'react';
import {
  Image,
  Platform,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { PRIVATE } from '@components/privacy/PrivateCover';
import { useCarSettings } from '@hooks/carSettings';
import { useLatest } from '@hooks/useLatest';
import { BASE_URL } from '@api/transport';
import { getSession } from '@platform/auth';

class Gone extends Error {}

export default function AuthImage({
  path,
  style,
  onError,
  onShown,
  resizeMode = 'contain',
}: {
  path: string;
  style?: StyleProp<ImageStyle>;
  /** gone: the car has no such picture, so asking again is no use (only the browser is told). */
  onError?: (gone?: boolean) => void;
  /** It is fetched (only the browser is told). */
  onShown?: () => void;
  resizeMode?: 'contain' | 'cover';
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  // undefined until the session is read.
  const [jwt, setJwt] = useState<string | null | undefined>(undefined);
  const web = Platform.OS === 'web';
  const hidden = useCarSettings(s => s.privacy);
  // A new onError must not fetch the picture again.
  const failed = useLatest(onError);
  const shown = useLatest(onShown);
  useEffect(() => {
    let live = true;
    getSession()
      .catch(() => null)
      .then(s => live && setJwt(s));
    return () => {
      live = false;
    };
  }, [path]);
  useEffect(() => {
    if (!web || jwt === undefined) return;
    let url: string | null = null;
    let live = true;
    fetch(BASE_URL + path, {
      headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
    })
      .then(r => {
        if (r.status === 404) throw new Gone();
        // 202: the car is still making it.
        if (!r.ok || r.status === 202) throw new Error(`HTTP ${r.status}`);
        return r.blob();
      })
      .then(b => {
        if (!live) return;
        if (!b || b.size === 0) throw new Error('empty');
        url = URL.createObjectURL(b);
        setBlobUrl(url);
        shown.current?.();
      })
      .catch(e => live && failed.current?.(e instanceof Gone));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path, web, jwt, failed, shown]);
  if (hidden) return <View style={[style as ViewStyle, PRIVATE]} />;
  if (web)
    return blobUrl ? (
      <Image source={{ uri: blobUrl }} style={style} resizeMode={resizeMode} />
    ) : null;
  if (jwt === undefined) return null;
  return (
    <Image
      // A list: React Native's Android Image drops the headers of a single source.
      source={[
        {
          uri: BASE_URL + path,
          headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
        },
      ]}
      style={style}
      resizeMode={resizeMode}
      onError={() => onError?.()}
    />
  );
}
