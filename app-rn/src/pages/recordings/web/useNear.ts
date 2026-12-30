// Browser: whether something has come near the screen: a long page doesn't load all its pictures at once.
import { useEffect, useRef, useState } from 'react';
import type { View } from 'react-native';

export function useNear(margin = 400) {
  const ref = useRef<View>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setNear(true);
        seen.disconnect();
      },
      { rootMargin: `${margin}px 0px` },
    );
    seen.observe(ref.current as unknown as Element);
    return () => seen.disconnect();
  }, [margin]);
  return { ref, near };
}
