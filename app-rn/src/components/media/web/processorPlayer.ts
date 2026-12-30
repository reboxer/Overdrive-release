// Browser: plays the live stream with the car's own decoder (Broadway), on the processor: for browsers with nothing else.
import { BASE_URL } from '@api/transport';
import { carScript } from '@platform/carScript';
import { show, type Play } from './livePlayer';
import { openStream } from './stream';

/** Player.js. */
interface Player {
  canvas: HTMLCanvasElement;
  worker?: Worker;
  decode(data: Uint8Array): void;
  onPictureDecoded: (b: unknown, width: number, height: number) => void;
}
const page = window as unknown as { Player: new (o: object) => Player };

const FILES = ['Decoder.js?v=pool1', 'YUVCanvas.js?v=3', 'Player.js?v=4'];
let loading: Promise<unknown> | null = null;
/** Once for the page; again after a failure. */
export const loadProcessor = () =>
  (loading ??= Promise.all(FILES.map(carScript)).catch(e => {
    loading = null;
    throw e;
  }));

export const playOnProcessor: Play = async (host, on) => {
  // The decoder's worker runs from a copy of its script, where a relative address means nothing.
  const base = new URL(`${BASE_URL}/shared/`, window.location.href).href;
  const code = await (await fetch(`${base}Decoder.js?v=pool1`)).text();
  const wasm = `"${base}avc.wasm"`;
  const worker = URL.createObjectURL(
    new Blob(
      [
        `var Module = Module || {}; Module.locateFile = p => p.endsWith('.wasm') ? ${wasm} : p;\n`,
        code.replace(/["']avc\.wasm["']/g, wasm),
      ],
      { type: 'application/javascript' },
    ),
  );
  const player = new page.Player({
    useWorker: true,
    transferMemory: true,
    workerFile: worker,
    webgl: true,
    reuseMemory: true,
    size: { width: 1280, height: 960 },
  });
  show(host, player.canvas);
  const stream = openStream('/ws?decoder=broadway', {
    ...on,
    data: packet => player.decode(packet),
  });
  player.onPictureDecoded = (_, width, height) => {
    stream.shown();
    on.frame(width, height);
  };
  return () => {
    stream.stop();
    player.worker?.terminate();
    URL.revokeObjectURL(worker);
  };
};
