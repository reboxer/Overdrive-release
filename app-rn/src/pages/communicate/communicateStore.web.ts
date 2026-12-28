// Browser: what the car can do right now, the voice level, and the talk under way.
import { create } from 'zustand';
import {
  getCommunicateStatus,
  getVoiceLevel,
  saveVoiceLevel,
  type CommunicateStatus,
  type VoiceLevel,
} from '@api/endpoints/remoteCommunication';
import { tr } from '@i18n/useT';
import { askedToSignIn } from '@auth/signInGate';
import { pauseForTalking } from '@features/cabinAudio/cabinAudio';
import { startTalking, type StopReason, type TalkSession } from './talkSession';

export const say = (key: string) => tr(`communicate.${key}`);

interface CommunicateState {
  status: CommunicateStatus | null;
  talk: 'idle' | 'connecting' | 'live';
  elapsedMs: number;
  level: number;
  /** Why the last talk ended; until the next look at the car. */
  ended: { title: string; text: string } | null;
  /** Null until the car has told it. */
  voice: VoiceLevel | null;
  voiceSaving: boolean;
  voiceNote: { text: string; tone?: 'good' | 'bad' };
}

export const useCommunicate = create<CommunicateState>(() => ({
  status: null,
  talk: 'idle',
  elapsedMs: 0,
  level: 0,
  ended: null,
  voice: null,
  voiceSaving: false,
  voiceNote: { text: '' },
}));
const { getState: get, setState: set } = useCommunicate;

const UNREACHABLE: CommunicateStatus = {
  reachable: false,
  carState: 'unreachable',
};

/** Not while talking: the line to the car is for the voice then. */
export async function refreshCar(): Promise<void> {
  if (get().talk !== 'idle') return;
  let status = UNREACHABLE;
  try {
    status = await getCommunicateStatus();
  } catch (e) {
    if (askedToSignIn(e)) return;
  }
  if (get().talk === 'idle') set({ status, ended: null });
}

/** Less often while there is nothing to wait for. */
export function pollDelay(s: CommunicateStatus | null): number {
  if (!s) return 5000;
  const off = (state?: string) =>
    !!state && (state === 'emergency_disabled' || state.endsWith('_disabled'));
  if (
    s.carState === 'off' ||
    (off(s.audioState) && off(s.listenerState) && off(s.messageState))
  )
    return 30000;
  const ready = s.audioReady || s.listenerReady || s.messagesReady;
  return s.reachable === false || !ready ? 15000 : 5000;
}

export function carStateOf(s: CommunicateStatus): string {
  if (s.carState) return s.carState;
  return s.reachable === false || !s.online ? 'unreachable' : 'unknown';
}

let session: TalkSession | null = null;

export function pressTalk(): void {
  const { status, talk, voiceSaving } = get();
  if (session || talk !== 'idle' || voiceSaving || !status?.audioReady) return;
  pauseForTalking(true);
  set({ talk: 'connecting', elapsedMs: 0, level: 0, ended: null });
  session = startTalking({
    live: () => set({ talk: 'live' }),
    progress: elapsedMs => set({ elapsedMs }),
    level: level => set({ level }),
    end: ({ failed, text }) => {
      session = null;
      pauseForTalking(false);
      set({
        talk: 'idle',
        elapsedMs: 0,
        level: 0,
        ended: text
          ? { title: say(failed ? 'cannot_talk' : 'talk_stopped'), text }
          : null,
      });
      // With nothing to read, the button is ready again as soon as the car is.
      if (!text) refreshCar();
    },
  });
}
export const releaseTalk = (why: StopReason = 'released') => session?.stop(why);

const levelNote = (v: VoiceLevel, saved = false) =>
  !v.outputLevelOverrideEnabled
    ? { text: say('using_car_volume') }
    : saved
    ? { text: say('saved'), tone: 'good' as const }
    : { text: '' };

export async function loadVoice(): Promise<void> {
  try {
    const voice = await getVoiceLevel();
    set({ voice, voiceNote: levelNote(voice) });
  } catch (e) {
    if (!askedToSignIn(e))
      set({
        voice: null,
        voiceNote: { text: say('output_unavailable'), tone: 'bad' },
      });
  }
}

export async function changeVoice(change: Partial<VoiceLevel>): Promise<void> {
  const before = get().voice;
  if (!before || get().voiceSaving) return;
  const next = { ...before, ...change };
  set({
    voice: next,
    voiceSaving: true,
    voiceNote: { text: say('saving') },
  });
  try {
    const voice = await saveVoiceLevel(next);
    set({ voice, voiceNote: levelNote(voice, true) });
  } catch (e) {
    askedToSignIn(e);
    set({
      voice: before,
      voiceNote: { text: say('could_not_save'), tone: 'bad' },
    });
  }
  set({ voiceSaving: false });
}
