// Shared: the live picture (LiveStream), one per platform.

export interface LiveStreamProps {
  /** Each change asks for one onFrame, at the next picture. */
  round: number;
  onFrame: (width: number, height: number) => void;
  /** The connection ended; it reconnects by itself. */
  onLost: () => void;
  /** This decoder can't show the stream. */
  onFail: () => void;
}
