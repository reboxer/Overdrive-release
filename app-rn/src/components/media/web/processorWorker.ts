// Browser: decodes the live stream on the processor, away from the page so that it stays responsive.
import wasm from './avc.wasm?url';
import { openBroadway } from './broadway';

/** To the worker: a packet of the stream, or a picture's memory to use again. */
export type ToWorker = { packet: Uint8Array } | { spare: ArrayBuffer };
/** From it: a picture (see broadway.ts), or that it can't go on. */
export type FromWorker =
  | { planes: ArrayBuffer; width: number; height: number }
  | { failed: string };

/** The page's end; `self` is typed as a window here. */
const page = self as unknown as {
  postMessage(message: FromWorker, handOver?: Transferable[]): void;
};

const SPARES = 3;
const spares: ArrayBuffer[] = [];
function room(size: number) {
  const spare = spares.pop();
  if (spare?.byteLength === size) return spare;
  // The picture's size changed.
  spares.length = 0;
  return new ArrayBuffer(size);
}

const decoder = fetch(wasm)
  .then(r => {
    if (!r.ok) throw new Error(`decoder: ${r.status}`);
    return r.arrayBuffer();
  })
  .then(file =>
    openBroadway(file, (picture, width, height) => {
      const planes = room(picture.length);
      new Uint8Array(planes).set(picture);
      page.postMessage({ planes, width, height }, [planes]);
    }),
  );

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  if ('spare' in data) {
    if (spares.length < SPARES) spares.push(data.spare);
    return;
  }
  try {
    // Packets that came before it was ready keep their order.
    (await decoder)(data.packet);
  } catch (e) {
    page.postMessage({ failed: String(e) });
  }
};
