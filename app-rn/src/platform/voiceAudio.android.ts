// Car: the microphone and speaker for a spoken conversation (VoiceAudioPackage.kt).
import {
  DeviceEventEmitter,
  NativeModules,
  PermissionsAndroid,
  type EmitterSubscription,
} from 'react-native';
import { VoiceAudioError, type VoiceAudio } from './voiceAudioTypes';

// Hermes has both; React Native's types don't.
declare const atob: (base64: string) => string;
declare const btoa: (bytes: string) => string;

const native = NativeModules.OverDriveVoiceAudio;

function toBytes(base64: string): ArrayBuffer {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}

function toBase64(pcm: ArrayBuffer): string {
  const bytes = new Uint8Array(pcm);
  let text = '';
  // In pieces: a call takes only so many arguments.
  for (let i = 0; i < bytes.length; i += 4096)
    text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(text);
}

/** Asks for the microphone; sound starts with start(). */
export async function openVoiceAudio(): Promise<VoiceAudio> {
  const answer = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  );
  if (answer !== PermissionsAndroid.RESULTS.GRANTED)
    throw new VoiceAudioError('mic_denied');
  let sub: EmitterSubscription | undefined;
  let closed = false;
  return {
    start: async (inputRate, outputRate, onSound) => {
      sub = DeviceEventEmitter.addListener('OverDriveVoiceSound', sound =>
        onSound(toBytes(sound)),
      );
      try {
        await native.start(inputRate, outputRate);
      } catch {
        throw new VoiceAudioError('mic_start_failed');
      }
      if (closed) native.stop();
    },
    play: pcm => native.play(toBase64(pcm)),
    newAnswer: () => native.newAnswer(),
    silence: () => native.silence(),
    close: () => {
      closed = true;
      sub?.remove();
      native.stop();
    },
  };
}
