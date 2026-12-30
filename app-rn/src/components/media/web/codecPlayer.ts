// Browser: plays the live stream on a canvas with the browser's own decoder (WebCodecs, secure pages only).
import {
  BASELINE,
  codecOf,
  join,
  sameBytes,
  splitUnits,
  UNIT,
  unitType,
} from './h264';
import { type LiveEvents } from './livePlayer';
import { openStream } from './stream';

/** Pictures waiting to be decoded; with more, it skips to the next key picture. */
const MOST_WAITING = 12;
const MOST_ERRORS = 5;

export const hasCodecs = () =>
  'VideoDecoder' in window && 'EncodedVideoChunk' in window;

/** Returns what stops it. */
export function playCodecs(canvas: HTMLCanvasElement, on: LiveEvents) {
  const pen = canvas.getContext('2d')!;
  let decoder: VideoDecoder | null = null;
  let sps: Uint8Array | null = null;
  let pps: Uint8Array | null = null;
  /** A key picture went in, so those that build on it can follow. */
  let started = false;
  let errors = 0;
  let picture: VideoFrame | null = null;
  let painting = 0;

  function dropPicture() {
    cancelAnimationFrame(painting);
    painting = 0;
    picture?.close();
    picture = null;
  }

  function paint() {
    painting = 0;
    if (!picture) return;
    const { displayWidth: width, displayHeight: height } = picture;
    // Setting a size clears the canvas.
    if (canvas.width !== width || canvas.height !== height)
      Object.assign(canvas, { width, height });
    pen.drawImage(picture, 0, 0, width, height);
    dropPicture();
    errors = 0;
    on.frame(width, height);
  }

  /** Only the newest picture waits for the screen. */
  function take(frame: VideoFrame) {
    stream.shown();
    picture?.close();
    picture = frame;
    painting ||= requestAnimationFrame(paint);
  }

  function closeDecoder() {
    dropPicture();
    if (decoder && decoder.state !== 'closed') decoder.close();
    decoder = null;
    started = false;
  }

  function newDecoder() {
    const made: VideoDecoder = new VideoDecoder({
      output: frame => (made === decoder ? take(frame) : frame.close()),
      error: () => made === decoder && recover(),
    });
    return made;
  }

  /** Ready for the stream's next key picture. */
  function setUp() {
    dropPicture();
    started = false;
    if (decoder) decoder.reset();
    else decoder = newDecoder();
    const codec = sps ? codecOf(sps) : BASELINE;
    const setups: VideoDecoderConfig[] = [
      { codec, hardwareAcceleration: 'prefer-hardware' },
      { codec },
      { codec: BASELINE },
    ];
    // Some phones have no hardware decoder for this kind of stream and only say so by failing.
    for (const setup of setups.slice(errors ? 1 : 0)) {
      try {
        return decoder.configure({ ...setup, optimizeForLatency: true });
      } catch {
        // The next one.
      }
    }
    stream.fail();
  }

  /** The browser closes a decoder that fails, so it takes a new one. */
  function recover() {
    closeDecoder();
    if (++errors > MOST_ERRORS) stream.fail();
    else setUp();
  }

  function decode(type: EncodedVideoChunkType, data: Uint8Array<ArrayBuffer>) {
    const timestamp = performance.now() * 1000;
    decoder?.decode(new EncodedVideoChunk({ type, timestamp, data }));
  }

  function feed(unit: Uint8Array<ArrayBuffer>) {
    const type = unitType(unit);
    if (type === UNIT.sps && !sameBytes(sps, unit)) {
      // The first one, or another quality.
      sps = unit.slice();
      setUp();
    }
    if (type === UNIT.pps && !sameBytes(pps, unit)) pps = unit.slice();
    if (!sps || (type !== UNIT.keyPicture && type !== UNIT.picture)) return;
    if (decoder && decoder.decodeQueueSize >= MOST_WAITING) setUp();
    if (type === UNIT.keyPicture) {
      decode('key', join(pps ? [sps, pps, unit] : [sps, unit]));
      started = true;
    } else if (started) decode('delta', unit);
  }

  function forget() {
    closeDecoder();
    sps = pps = null;
  }

  const stream = openStream('/ws', {
    opened: on.opened,
    data(packet) {
      try {
        splitUnits(packet).forEach(feed);
      } catch {
        recover();
      }
    },
    lost() {
      forget();
      on.lost();
    },
    fail() {
      forget();
      on.fail();
    },
  });
  return () => {
    stream.stop();
    forget();
  };
}
