// Browser: what the live stream's three decoders have in common.

export interface LiveEvents {
  opened?: () => void;
  /** A new picture is there. */
  frame: (width: number, height: number) => void;
  /** The connection ended; another one follows. */
  lost: () => void;
  /** This decoder can't show the stream. */
  fail: () => void;
}

/** Plays inside the element; returns what stops it. */
export type Play = (host: HTMLElement, on: LiveEvents) => Promise<() => void>;

/** Puts the picture's element in, as large as fits. */
export function show<E extends HTMLElement>(host: HTMLElement, picture: E): E {
  Object.assign(picture.style, {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
  });
  host.appendChild(picture);
  return picture;
}
