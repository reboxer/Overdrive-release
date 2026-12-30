// Browser: runs avc.wasm, the H.264 decoder in C (Broadway). This is what Emscripten's start code did for it: the
// addresses below come from how the file was compiled, and change only with the file.

const MEMORY = 50 * 1024 * 1024;
const PAGE = 64 * 1024;
const STACK = 5 * 1024 * 1024;
/** Where the C code keeps the end of its heap: right after its own constants. */
const HEAP_END_AT = 10928;
const STACK_START = HEAP_END_AT + 16;
/** The most one packet can hold. */
const PACKET = 1024 * 1024;

interface Core {
  _broadwayInit(): void;
  /** Returns where packets go. */
  _broadwayCreateStream(size: number): number;
  /** Decodes what was put there; a finished picture is announced before it returns. */
  _broadwayPlayStream(length: number): void;
}

/** A picture's three planes, one after another: brightness, then the two colours at half size. Copy it to keep it. */
type OnPicture = (
  planes: Uint8Array<ArrayBuffer>,
  width: number,
  height: number,
) => void;

/** Starts a decoder; returns what takes the packets. */
export async function openBroadway(
  file: BufferSource,
  onPicture: OnPicture,
): Promise<(packet: Uint8Array) => void> {
  const pages = MEMORY / PAGE;
  const memory = new WebAssembly.Memory({ initial: pages, maximum: pages });
  // The memory never grows, so these stay valid.
  const bytes = new Uint8Array(memory.buffer as ArrayBuffer);
  const words = new Int32Array(memory.buffer);
  words[HEAP_END_AT / 4] = STACK_START + STACK;

  const stop = (why: string) => () => {
    throw new Error(`decoder: ${why}`);
  };
  const { instance } = await WebAssembly.instantiate(file, {
    env: {
      memory,
      table: new WebAssembly.Table({
        initial: 10,
        maximum: 10,
        element: 'anyfunc',
      }),
      tableBase: 0,
      DYNAMICTOP_PTR: HEAP_END_AT,
      STACKTOP: STACK_START,
      abort: stop('aborted'),
      getTotalMemory: () => MEMORY,
      enlargeMemory: stop('out of memory'),
      abortOnCannotGrowMemory: stop('out of memory'),
      _emscripten_memcpy_big: (to: number, from: number, length: number) => {
        bytes.copyWithin(to, from, from + length);
        return to;
      },
      // C's files, only there for its log lines: say that everything was written.
      ___setErrNo: () => 0,
      ___syscall6: () => 0,
      ___syscall54: () => 0,
      ___syscall140: () => 0,
      ___syscall146: (_: number, args: number) => {
        const [, list, count] = words.subarray(args / 4);
        let length = 0;
        for (let i = 0; i < count; i++) length += words[list / 4 + i * 2 + 1];
        return length;
      },
      _broadwayOnHeadersDecoded: () => {},
      _broadwayOnPictureDecoded: (at: number, width: number, height: number) =>
        onPicture(
          bytes.subarray(at, at + (width * height * 3) / 2),
          width,
          height,
        ),
    },
  });

  const core = instance.exports as unknown as Core;
  core._broadwayInit();
  const input = core._broadwayCreateStream(PACKET);
  return packet => {
    if (packet.length > PACKET) return;
    bytes.set(packet, input);
    core._broadwayPlayStream(packet.length);
  };
}
