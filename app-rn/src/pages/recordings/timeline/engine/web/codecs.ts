// What a clip's header says: whether this browser can play it, and whether it has sound.

/** A full name for each kind of video a clip may be, to ask the browser with. */
const NAMES: Record<string, string> = {
  avc1: 'avc1.42E01E',
  avc3: 'avc3.42E01E',
  hvc1: 'hvc1.1.6.L93.B0',
  hev1: 'hev1.1.6.L93.B0',
  av01: 'av01.0.04M.08',
  vp09: 'vp09.00.10.08',
};

/** An iPhone has only the managed one. */
export const mediaSource = (): typeof MediaSource | undefined =>
  window.MediaSource ??
  (window as { ManagedMediaSource?: typeof MediaSource }).ManagedMediaSource;

export function canPlay(codec: string, container = 'video/mp4'): boolean {
  const name = NAMES[codec] ?? codec;
  return (
    mediaSource()?.isTypeSupported(`${container};codecs="${name}"`) ?? true
  );
}

/** Which tracks it has: the stream can't change that while it plays. */
export type Tracks = 'both' | 'video' | 'audio' | '';
export const tracksOf = (video: boolean, audio: boolean): Tracks =>
  video ? (audio ? 'both' : 'video') : audio ? 'audio' : '';

const INSIDE = ['moov', 'trak', 'mdia', 'minf', 'stbl'];

export function readHeader(data: ArrayBuffer): {
  tracks: Tracks;
  codec: string | null;
} {
  const view = new DataView(data);
  const word = (at: number) =>
    at + 4 <= data.byteLength
      ? String.fromCharCode(...new Uint8Array(data, at, 4))
      : '';
  let [kind, codec, audio] = ['', null as string | null, false];
  const walk = (from: number, to: number) => {
    let at = from;
    while (at + 8 <= to) {
      const size = view.getUint32(at) || to - at;
      const type = word(at + 4);
      if (size < 8 || at + size > to) return;
      if (INSIDE.includes(type)) walk(at + 8, at + size);
      else if (type === 'hdlr') {
        kind = word(at + 16);
        audio ||= kind === 'soun';
      } else if (type === 'stsd' && kind === 'vide') codec ??= word(at + 20);
      at += size;
    }
  };
  walk(0, data.byteLength);
  return { tracks: tracksOf(!!codec, audio), codec };
}
