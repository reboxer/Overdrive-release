// Shared: the hands-free voice assistant: its settings, what it is doing, and the voices it learned.
import { create } from 'zustand';
import {
  forgetAllVoices,
  forgetVoice,
  getVoiceStatus,
  saveVoice,
  trainVoice,
  VoiceError,
  type VoiceConfig,
  type VoiceMode,
  type VoiceStatus,
} from '@api/endpoints/voiceAssistant';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { askedToSignIn } from '@auth/signInGate';

/** The car starts a training within this time, or it isn't listening. */
const PICKUP_MS = 30000;

export const vt = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`voice_assistant.${key}`, vars);

interface HandsFreeState {
  config: VoiceConfig | null;
  status: VoiceStatus | null;
  failed: boolean;
  saving: boolean;
  /** The training started here, until the car reports its end. */
  training: { id: string; music: boolean; since: number } | null;
  /** Starting a training, or forgetting a voice. */
  trainBusy: boolean;
  /** How the last training went. */
  trained: string | null;
}

export const useHandsFree = create<HandsFreeState>(() => ({
  config: null,
  status: null,
  failed: false,
  saving: false,
  training: null,
  trainBusy: false,
  trained: null,
}));
const { getState: get, setState: set } = useHandsFree;

export const aiReady = (s: HandsFreeState) => !!s.status?.genai?.ready;

let saves = 0;
export async function loadHandsFree(): Promise<void> {
  const before = saves;
  try {
    const status = await getVoiceStatus();
    set(s => ({
      status,
      failed: false,
      // A read from before a save must not undo it.
      config:
        !s.saving && before === saves && status.config
          ? status.config
          : s.config,
    }));
  } catch (e) {
    if (!askedToSignIn(e) && !get().status) set({ failed: true });
  }
  followTraining();
}

function followTraining() {
  const { training, status } = get();
  if (!training) return;
  const report = status?.runtime?.enroll;
  const mine = report?.id === training.id ? report : undefined;
  const end = (key: string) => set({ training: null, trained: vt(key) });
  if (mine?.state === 'saved')
    end(training.music ? 'enroll_music_saved' : 'enroll_saved');
  else if (mine?.state === 'failed')
    end(
      mine.reason === 'no_speech'
        ? 'enroll_failed_no_speech'
        : training.music
        ? 'enroll_music_failed'
        : 'enroll_failed',
    );
  else if (!mine?.state && Date.now() - training.since > PICKUP_MS)
    end('enroll_not_running');
}

export async function saveHandsFree(patch: Partial<VoiceConfig>) {
  if (get().saving || !get().config) return;
  saves++;
  set({ saving: true });
  try {
    set({ config: await saveVoice(patch) });
  } catch (e) {
    if (!askedToSignIn(e))
      showToast(
        vt(
          e instanceof VoiceError && e.code === 'genai_not_ready'
            ? 'needs_genai'
            : 'save_failed',
        ),
        'error',
      );
  } finally {
    set({ saving: false });
  }
  if ('enabled' in patch || 'mode' in patch) loadHandsFree();
}

export function switchHandsFree(enabled: boolean) {
  const s = get();
  // Without the provider's voice only Local can work.
  const stuck = enabled && s.config?.mode !== 'local' && !aiReady(s);
  saveHandsFree({ enabled, ...(stuck && { mode: 'local' }) });
}

export function pickMode(mode: VoiceMode) {
  if (mode !== get().config?.mode) saveHandsFree({ mode });
}

async function trainCall(
  run: () => Promise<unknown>,
  failed: (code: string) => string,
) {
  const s = get();
  if (s.trainBusy || s.training) return;
  set({ trainBusy: true });
  try {
    await run();
  } catch (e) {
    if (!askedToSignIn(e))
      showToast(vt(failed(e instanceof VoiceError ? e.code : '')), 'error');
  } finally {
    set({ trainBusy: false });
  }
  loadHandsFree();
}

export const train = (music: boolean, name: string) =>
  trainCall(
    async () => {
      set({ trained: null });
      const { id } = await trainVoice(music, name.trim());
      if (id) set({ training: { id, music, since: Date.now() } });
    },
    code =>
      code === 'voices_full'
        ? 'enroll_full'
        : code === 'moving'
        ? 'enroll_moving'
        : 'enroll_start_failed',
  );

const sure = (message: string, label: string) =>
  confirm({
    title: label,
    message,
    confirmLabel: label,
    cancelLabel: vt('enroll_cancel'),
    danger: true,
  });

export async function forgetAll() {
  if (await sure(vt('enroll_clear_confirm'), vt('enroll_clear')))
    trainCall(
      async () => {
        await forgetAllVoices();
        set({ trained: null });
      },
      () => 'enroll_clear_failed',
    );
}

export async function forgetOne(id: string, name: string) {
  if (
    await sure(vt('enroll_forget_confirm', { name }), vt('enroll_voice_forget'))
  )
    trainCall(
      async () => {
        await forgetVoice(id);
        set({ trained: null });
      },
      () => 'enroll_forget_failed',
    );
}
