// The timeline's sound on both platforms.
export interface Sound {
  muted: boolean;
  /** 0 to 1. */
  volume: number;
  /** Missing where the device sets it. */
  setVolume?: (volume: number) => void;
}
