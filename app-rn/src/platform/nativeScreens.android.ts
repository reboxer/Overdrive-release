// Car: open the screens that stay native.
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveRoadSense;

export const openMap: (() => void) | null = () => native.openMap();
