// Shared: vehicle control's pictures, for LineIcon.
import {
  BabyIcon,
  BanIcon,
  BellIcon,
  BoxIcon,
  ChevronDownIcon,
  CircleLetterPIcon,
  CloudIcon,
  DoorClosedIcon,
  DoorOpenIcon,
  GlobeIcon,
  LampCeilingIcon,
  LightbulbIcon,
  LoaderIcon,
  LockIcon,
  LockOpenIcon,
  MinusIcon,
  PlusIcon,
  PowerIcon,
  PowerOffIcon,
  RotateCwIcon,
  ShieldCheckIcon,
  SlidersVerticalIcon,
  SteeringWheelIcon,
  ThermometerIcon,
  Volume2Icon,
  ZapIcon,
} from '@components/icons/lucide';

export const ICON = {
  surround: GlobeIcon,
  cube: BoxIcon,
  cloud: CloudIcon,
  lock: LockIcon,
  unlock: LockOpenIcon,
  proximity:
    '<path d="M9 6V3l8 9-8 9v-6l8-9M9 6l8 12"/><path d="M5 8a6 6 0 0 0 0 8M2 5a10 10 0 0 0 0 14"/>',
  flash: ZapIcon,
  find: '<g fill="currentColor" stroke="none"><path d="M12 10.9c-.61 0-1.1.49-1.1 1.1s.49 1.1 1.1 1.1c.61 0 1.1-.49 1.1-1.1s-.49-1.1-1.1-1.1zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm2.19 12.19L6 18l3.81-8.19L18 6l-3.81 8.19z"/></g>',
  powerOn: PowerIcon,
  powerOff: PowerOffIcon,
  trunkOpen: DoorOpenIcon,
  trunkClose: DoorClosedIcon,
  acOn: LoaderIcon,
  acOff: BanIcon,
  minus: MinusIcon,
  plus: PlusIcon,
  dingDong: BellIcon,
  chime:
    '<line x1="6" y1="9" x2="6" y2="15"/><line x1="12" y1="9" x2="12" y2="15"/><line x1="18" y1="9" x2="18" y2="15"/>',
  alarm: BellIcon,
  stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  engine:
    '<path d="M6 12h4l2-3 3 6 2-3h1"/><rect x="2" y="7" width="20" height="10" rx="2"/>',
  reboot: RotateCwIcon,
  seatHeat1:
    '<g transform="scale(0.025) translate(0 960)" fill="currentColor" stroke="none"><path d="m801-458-66-44 13-21q6-9 9-18.5t3-20.5q0-14-5-27t-15-23q-21-21-32.5-48.5T696-718q0-23 6.5-44t18.5-40l13-20 67 44-14 21q-6 9-8.5 18.5T776-718q0 14 5 27t15 23q21 21 32.5 48.5T840-562q0 23-6.5 44T815-478l-14 20Zm-168 0-66-44 13-21q6-9 9-18.5t3-20.5q0-14-5-27t-15-23q-21-21-32.5-48.5T528-718q0-23 6.5-44t18.5-40l13-20 67 44-14 21q-6 9-8.5 18.5T608-718q0 14 5 27t15 23q21 21 32.5 48.5T672-562q0 23-6.5 44T647-478l-14 20Zm-167 0-67-44 14-21q6-9 9-18.5t3-20.5q0-14-5.5-27T404-612q-21-21-32.5-48.5T360-718q0-23 6-44t19-40l14-20 67 44-14 21q-6 8-9 18t-3 21q0 14 5 27t15 23q21 21 32.5 48.5T504-562q0 23-6.5 44T479-478l-13 20ZM302-120q-27 0-48-16.5T225-179l-96-373q-4-15-6.5-30.5T120-614q0-28 6.5-55t19.5-52q9-18 25.5-28.5T208-760q23 0 40 17t17 40q0 11-4 21t-12 18q-19 20-22.5 46.5T234-566l20 42q29 63 47.5 130T320-257v44q17-11 36-19t40-8h204q34 0 57.5 23.5T681-160v40H302Z"/></g>',
  seatCool1:
    '<g transform="scale(0.025) translate(0 960)" fill="currentColor" stroke="none"><path d="M302-120q-27 0-48-16.5T225-179l-96-373q-4-15-6.5-30.5T120-614q0-28 6.5-55t19.5-52q9-18 25.5-28.5T208-760q23 0 40 17t17 40q0 11-4 21t-12 18q-19 20-22.5 46.5T234-566l20 42q29 63 47.5 130T320-257v44q17-11 36-19t40-8h204q34 0 57.5 23.5T681-160v40H302Zm268-240v-88l-69 69-42-42 111-111v-38h-38L421-459l-42-42 69-69h-88v-60h88l-69-69 42-42 111 111h38v-38L459-779l42-42 69 69v-88h60v88l69-69 42 42-111 111v38h38l111-111 42 42-69 69h88v60h-88l69 69-42 42-111-111h-38v38l111 111-42 42-69-69v88h-60Z"/></g>',
  seatHeat2:
    '<g transform="scale(0.025) translate(0 960)" fill="currentColor" stroke="none"><path d="m561-458-66-44 13-21q6-9 9-18.5t3-20.5q0-14-5.5-27T499-612q-21-21-32-48.5T456-718q0-23 6.5-44t18.5-40l13-20 67 44-14 21q-6 9-9 18.5t-3 20.5q0 14 5.5 27t15.5 23q21 21 32 48.5t11 57.5q0 23-6 44t-18 40l-14 20Zm-168 0-66-44 13-21q6-9 9-18.5t3-20.5q0-14-5.5-27T331-612q-21-21-32-48.5T288-718q0-23 6.5-44t18.5-40l13-20 67 44-14 21q-6 9-9 18.5t-3 20.5q0 14 5.5 27t15.5 23q21 21 32 48.5t11 57.5q0 23-6 44t-18 40l-14 20Zm-168 0-66-44 14-21q6-9 8.5-18.5T184-562q0-14-5-27t-15-23q-21-21-32.5-48.5T120-718q0-23 6-44t19-40l14-20 66 44-14 21q-6 8-9 18t-3 21q0 14 5.5 27t15.5 23q21 21 32.5 48.5T264-562q0 23-6.5 44T239-478l-14 20Zm54 338v-40q0-33 23-56.5t57-23.5h204q21 0 40 8t36 19v-44q0-70 19-137t48-130l19-42q11-25 8-51.5T711-664q-8-8-12-18t-4-21q0-23 16.5-40t39.5-17q20 0 37 10.5t26 28.5q13 25 19.5 52t6.5 55q0 16-2 31.5t-7 30.5l-96 373q-8 26-29.5 42.5T657-120H279Z"/></g>',
  seatCool2:
    '<g transform="scale(0.025) translate(0 960)" fill="currentColor" stroke="none"><path d="M279-120v-40q0-33 23.5-56.5T360-240h203q21 0 40.5 8t36.5 19v-44q0-70 18.5-137T706-524l20-42q11-25 7.5-51.5T711-664q-8-8-12-18t-4-21q0-23 16.5-40t39.5-17q20 0 37 10.5t26 28.5q13 25 19.5 52t6.5 55q0 16-2 31.5t-7 30.5l-96 373q-8 26-29 42.5T658-120H279Zm51-240v-88l-69 69-43-42 112-111v-38h-38L181-459l-43-42 69-69h-87v-60h87l-69-69 43-42 111 111h38v-38L218-779l43-42 69 69v-88h60v88l68-69 43 42-111 111v38h37l111-111 43 42-69 69h88v60h-88l69 69-43 42-111-111h-37v38l111 111-43 42-68-69v88h-60Z"/></g>',
  wheel: SteeringWheelIcon,
  memory:
    '<g fill="currentColor" stroke="none"><path d="M5.35 5.64c-.9-.64-1.12-1.88-.49-2.79.63-.9 1.88-1.12 2.79-.49.9.64 1.12 1.88.49 2.79-.64.9-1.88 1.12-2.79.49zM16 19H8.93c-1.48 0-2.74-1.08-2.96-2.54L4 7H2l1.99 9.76C4.37 19.2 6.47 21 8.94 21H16v-2zm.23-4h-4.88l-1.03-4.1c1.58.89 3.28 1.54 5.15 1.22V9.99c-1.63.31-3.44-.27-4.69-1.25L9.14 7.47c-.23-.18-.49-.3-.76-.38-.32-.09-.66-.12-.99-.06h-.02c-1.23.22-2.05 1.39-1.84 2.61l1.35 5.92C7.16 16.98 8.39 18 9.83 18h6.85l3.82 3 1.5-1.5-5.77-4.5z"/></g>',
  drl: '<path d="M10 7H8a5 5 0 0 0 0 10h2Z"/><circle cx="14" cy="8" r=".6"/><circle cx="14" cy="12" r=".6"/><circle cx="14" cy="16" r=".6"/><circle cx="17.5" cy="8" r=".4"/><circle cx="17.5" cy="12" r=".4"/><circle cx="17.5" cy="16" r=".4"/><circle cx="21" cy="8" r=".2"/><circle cx="21" cy="12" r=".2"/><circle cx="21" cy="16" r=".2"/>',
  cabin: LampCeilingIcon,
  slw: '<path d="M5.5 17.5a8.5 8.5 0 1 1 15-5.5m-15 5.5 2-1m-4-4.5h2m0-5.5L7 8m4.5-4v2m6 .5L16 8m4.5 4h-2"/><path d="m13 12 3-4" stroke-width="1"/><circle cx="12" cy="14" r="1"/><path d="m12.9 16-2 1.6H9.3V20h1.6l2 1.6zm2 1.6 2.4 2.4m0-2.4L14.9 20" stroke-width="1"/>',
  cpd: BabyIcon,
  climate: ThermometerIcon,
  windows:
    '<g transform="scale(0.025) translate(0 960)" fill="currentColor" stroke="none"><path d="M583-620q-10 0-18-6t-11-16l-57-200q-4-14 5-26t24-12h263q10 0 18 6t11 16l57 200q4 14-5 26t-24 12H583Zm23-60h200l-40-140H566l40 140Zm-341 0q-29 0-49-20t-20-49q0-29 20-50t49-21q29 0 50 21t21 50q0 29-21 49t-50 20Zm257 560H241q-26 0-44.5-17T173-180L80-645h63l87 465h292v60ZM762-20 644-225H330q-26 0-46.5-15T258-280l-47-248q-9-46 23-81.5t80-35.5q35 0 60 22.5t32 56.5l46 240h166q20 0 35 12t25 29L815-50l-53 30ZM606-680l-40-140 40 140Z"/></g>',
  lights: LightbulbIcon,
  adas: ShieldCheckIcon,
  charging: ZapIcon,
  sound: Volume2Icon,
  safety: CircleLetterPIcon,
  diag: SlidersVerticalIcon,
  interior:
    '<path d="M7 4.5c0-.8.7-1.5 1.5-1.5h3c.8 0 1.4.6 1.5 1.4l.9 8.6H8.2L7 4.5z"/><path d="M6 13h11a1.5 1.5 0 0 1 1.5 1.5V17H7.5A1.5 1.5 0 0 1 6 15.5V13z"/><path d="M8.5 17v3.5M16 17v3.5"/>',
  down: ChevronDownIcon,
};
