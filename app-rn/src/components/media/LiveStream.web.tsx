// Browser: the live picture. The best decoder the browser has: its own (WebCodecs, secure pages only), its video
// element (jmuxer), or the car's own decoder on the processor (Broadway).
import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLatest } from '@hooks/useLatest';
import type { LiveStreamProps } from './liveStreamTypes';
import { hasCodecs, playCodecs } from './web/codecPlayer';
import { show, type LiveEvents, type Play } from './web/livePlayer';
import { loadMuxer, playMuxed } from './web/muxPlayer';
import { loadProcessor, playOnProcessor } from './web/processorPlayer';

interface Decoder {
  works: () => boolean;
  load?: () => Promise<unknown>;
  play: Play;
}

const apple =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

const CODECS: Decoder = {
  works: hasCodecs,
  play: async (host, on) =>
    playCodecs(show(host, document.createElement('canvas')), on),
};
const MUXED: Decoder = {
  works: () => 'MediaSource' in window && !apple,
  load: loadMuxer,
  play: playMuxed,
};
const PROCESSOR: Decoder = {
  works: () => true,
  load: loadProcessor,
  play: playOnProcessor,
};

/** Best first; one that fails is dropped for as long as the page is open. */
const decoders = [CODECS, MUXED, PROCESSOR].filter(d => d.works());

/** Loads the decoder to use; throws when none can be. */
export async function prepareDecoder(): Promise<'hardware' | 'software'> {
  for (;;) {
    try {
      await decoders[0].load?.();
      return decoders[0] === PROCESSOR ? 'software' : 'hardware';
    } catch (e) {
      if (!retireDecoder()) throw e;
    }
  }
}

/** Moves on to the next decoder; false when there is none. */
export function retireDecoder(): boolean {
  if (decoders.length < 2) return false;
  decoders.shift();
  return true;
}

export default function LiveStream(props: LiveStreamProps) {
  const host = useRef<View>(null);
  const latest = useLatest(props);
  const asked = useRef(true);
  useEffect(() => {
    asked.current = true;
  }, [props.round]);
  useEffect(() => {
    const el = host.current as unknown as HTMLElement;
    let stop: (() => void) | null = null;
    let over = false;
    const live =
      <A extends unknown[]>(fn: (...a: A) => void) =>
      (...a: A) => {
        if (!over) fn(...a);
      };
    const hooks: LiveEvents = {
      frame: live((w, h) => {
        if (!asked.current) return;
        asked.current = false;
        latest.current.onFrame(w, h);
      }),
      lost: live(() => {
        asked.current = true;
        latest.current.onLost();
      }),
      fail: live(() => latest.current.onFail()),
    };
    decoders[0].play(el, hooks).then(
      s => {
        if (over) s();
        else stop = s;
      },
      () => hooks.fail(),
    );
    return () => {
      over = true;
      stop?.();
      el.replaceChildren();
    };
  }, [latest]);
  return <View ref={host} style={StyleSheet.absoluteFill} />;
}
