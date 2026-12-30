// Shared: the car's buttons by name. A long press arrives as a button code of its own (302 is a long 87), so the
// codes for long presses run at once and the others have no long press.
import type { PressType } from '@api/endpoints/keymap';

interface KnownButton {
  code: number;
  /** Under keymap. */
  text: string;
  press: PressType[];
}

const BOTH: PressType[] = ['single', 'double'];
const ONCE: PressType[] = ['single'];

const BUTTONS: KnownButton[] = [
  { code: 87, text: 'btn_next', press: BOTH },
  { code: 88, text: 'btn_prev', press: BOTH },
  { code: 289, text: 'btn_mode', press: BOTH },
  { code: 291, text: 'btn_vol_up', press: ONCE },
  { code: 292, text: 'btn_vol_down', press: ONCE },
  { code: 293, text: 'btn_mute', press: BOTH },
  { code: 294, text: 'btn_surround', press: BOTH },
  { code: 304, text: 'btn_voice', press: BOTH },
  { code: 305, text: 'btn_rotate', press: BOTH },
  { code: 313, text: 'btn_phone', press: BOTH },
  { code: 317, text: 'btn_power', press: BOTH },
  { code: 302, text: 'btn_next_long', press: ONCE },
  { code: 303, text: 'btn_prev_long', press: ONCE },
  { code: 306, text: 'btn_rotate_long', press: ONCE },
  { code: 312, text: 'btn_voice_long', press: ONCE },
];

const ANY: PressType[] = ['single', 'double', 'long'];

/** DiLink 5: the car's own key number after this. Its cluster page key (19) never reaches an app. */
const DI5 = 65536;
const DI5_BUTTONS: KnownButton[] = [
  { code: DI5 + 1, text: 'btn_surround', press: ANY },
  { code: DI5 + 2, text: 'btn_rotate', press: ANY },
  { code: DI5 + 7, text: 'btn_mode', press: ANY },
  { code: DI5 + 8, text: 'btn_left', press: ANY },
  { code: DI5 + 9, text: 'btn_wheel_press', press: ANY },
  { code: DI5 + 10, text: 'btn_right', press: ANY },
  { code: DI5 + 11, text: 'btn_voice', press: BOTH },
  { code: DI5 + 12, text: 'btn_phone', press: BOTH },
  { code: DI5 + 13, text: 'btn_cluster_return', press: BOTH },
  { code: DI5 + 17, text: 'btn_wheel_up', press: BOTH },
  { code: DI5 + 18, text: 'btn_wheel_down', press: BOTH },
  { code: DI5 + 20, text: 'btn_right_custom', press: ANY },
];
export const buttonsOf = (dilink5: boolean) =>
  dilink5 ? DI5_BUTTONS : BUTTONS;

export const buttonOf = (code: number) =>
  buttonsOf(code >= DI5).find(b => b.code === code);
export const pressTypesOf = (code: number) => buttonOf(code)?.press ?? ANY;

/** Buttons whose own function the car runs below Android, where an app can't stop it. */
const OWN_FUNCTION: Record<number, string> = {
  293: 'native_side_effect_warn',
  313: 'native_side_effect_warn',
  304: 'native_side_effect_voice_warn',
  327: 'native_side_effect_voice_warn',
};

/** The text that says so; DiLink 5 runs every button's own function. */
export const ownFunction = (code: number): string | undefined =>
  code >= DI5 ? 'native_side_effect_di5_warn' : OWN_FUNCTION[code];
