// Shared: a spoken conversation: microphone and speaker here, the provider's voice through the car service.
import { create } from 'zustand';
import i18next from 'i18next';
import { dropSocket, openCarSocket } from '@api/carSocket';
import type { ActionProposal } from '@api/endpoints/genAi';
import { openVoiceAudio } from '@platform/voiceAudio';
import { VoiceAudioError, type VoiceAudio } from '@platform/voiceAudioTypes';
import { showToast } from '@platform/toast';
import { gt } from '../assistantText';
import {
  addMessage,
  onActionDone,
  patchMessage,
  stopAnswer,
  type ContextRequest,
} from './chatStore';
import { onProviderChange, useGenAi } from '../genAiStore';

const TRANSCRIPT_MAX = 600;
/** More unsent sound than this and the answers would come far too late. */
const UNSENT_MAX = 262144;

interface VoiceState {
  state: 'off' | 'starting' | 'live';
  phase: 'listening' | 'thinking' | 'speaking';
  /** What the assistant is saying. */
  transcript: string;
}

export const useVoice = create<VoiceState>(() => ({
  state: 'off',
  phase: 'listening',
  transcript: '',
}));
const { getState: get, setState: set } = useVoice;

interface Session {
  audio: VoiceAudio | null;
  socket: WebSocket | null;
  inputRate: number;
  outputRate: number;
  answer: { itemId: string; contentIndex: number } | null;
  /** The message with a proposed action, waiting for its spoken words. */
  proposal: number | null;
  /** Unanswered questions about sharing data: their message. */
  asked: Map<string, { id: number; request: ContextRequest }>;
}
let session: Session | null = null;

interface VoiceMessage {
  type: string;
  text?: string;
  state?: VoiceState['phase'];
  reason?: string;
  inputSampleRate?: number;
  outputSampleRate?: number;
  itemId?: string;
  contentIndex?: number;
  token?: string;
  mode?: string;
  query?: string;
  approved?: boolean;
  actionProposal?: ActionProposal;
}

function tell(s: Session, message: object): boolean {
  if (s.socket?.readyState !== 1) return false;
  s.socket.send(JSON.stringify(message));
  return true;
}

export function stopVoice(reason = 'Stopped') {
  const s = session;
  if (!s) return;
  session = null;
  s.asked.forEach(({ id, request }) =>
    patchMessage(id, { context: { ...request, state: 'refused' } }),
  );
  tell(s, { type: 'stop', reason });
  dropSocket(s.socket);
  s.audio?.close();
  set({ state: 'off', phase: 'listening', transcript: '' });
}

function failVoice(s: Session, message: string) {
  if (session !== s) return;
  stopVoice(message);
  showToast(message, 'error');
}

/** Drops the sound not heard yet, and tells the provider how far its answer got. */
async function silence(s: Session) {
  const { answer } = s;
  s.answer = null;
  const heard = await s.audio?.silence();
  if (answer?.itemId)
    tell(s, {
      type: 'truncate',
      itemId: answer.itemId,
      contentIndex: answer.contentIndex,
      audioEndMs: heard ?? 0,
    });
}

async function goLive(s: Session) {
  set({ state: 'live', phase: 'listening' });
  try {
    await s.audio!.start(s.inputRate, s.outputRate, pcm => {
      if (session !== s || s.socket?.readyState !== 1) return;
      // Only the browser tells.
      const { bufferedAmount = 0 } = s.socket as { bufferedAmount?: number };
      if (bufferedAmount > UNSENT_MAX)
        return failVoice(s, gt('voice_too_slow'));
      s.socket.send(pcm);
    });
  } catch (e) {
    failVoice(
      s,
      gt(e instanceof VoiceAudioError ? e.problem : 'mic_processing_failed'),
    );
  }
}

function onControl(s: Session, m: VoiceMessage) {
  switch (m.type) {
    case 'connected':
    case 'live':
      s.inputRate = m.inputSampleRate || s.inputRate;
      s.outputRate = m.outputSampleRate || s.outputRate;
      if (m.type === 'live' && get().state === 'starting') goLive(s);
      break;
    case 'state':
      set({ phase: m.state || 'listening' });
      break;
    case 'audio_item':
      s.answer = {
        itemId: m.itemId ?? '',
        contentIndex: m.contentIndex ?? 0,
      };
      s.audio?.newAnswer();
      break;
    case 'clear':
      silence(s);
      break;
    case 'action_proposal':
      if (m.actionProposal)
        s.proposal = addMessage({
          role: 'assistant',
          content: m.text ?? '',
          mode: 'vehicle_action',
          actionProposal: m.actionProposal,
        });
      break;
    case 'context_request': {
      if (!m.token) break;
      const request: ContextRequest = {
        token: m.token,
        mode: m.mode ?? '',
        query: m.query ?? '',
        state: 'asked',
      };
      const id = addMessage({
        role: 'assistant',
        content: gt('share_voice_prompt'),
        mode: request.mode,
        context: request,
      });
      s.asked.set(m.token, { id, request });
      break;
    }
    case 'context_resolved': {
      const asked = s.asked.get(m.token ?? '');
      if (!asked) break;
      s.asked.delete(asked.request.token);
      patchMessage(asked.id, {
        context: { ...asked.request, state: m.approved ? 'shared' : 'refused' },
      });
      break;
    }
    case 'transcript_delta':
      set(v => ({
        transcript: (v.transcript + (m.text ?? '')).slice(-TRANSCRIPT_MAX),
      }));
      break;
    case 'transcript_done': {
      const said = (m.text || get().transcript).trim();
      set({ transcript: '' });
      if (!said) break;
      if (s.proposal !== null) patchMessage(s.proposal, { content: said });
      else addMessage({ role: 'assistant', content: said });
      s.proposal = null;
      break;
    }
    case 'failed':
      failVoice(s, m.reason || gt('realtime_provider_failed'));
      break;
    case 'stopped':
      stopVoice(m.reason);
      if (m.reason !== 'Stopped' && m.reason !== 'Voice session closed')
        showToast(m.reason || gt('voice_session_ended'), 'info');
  }
}

async function start() {
  const { status } = useGenAi.getState();
  if (session || !status?.enabled || !status.nativeRealtimeAudioAvailable)
    return;
  const s: Session = {
    audio: null,
    socket: null,
    inputRate: status.provider === 'gemini' ? 16000 : 24000,
    outputRate: 24000,
    answer: null,
    proposal: null,
    asked: new Map(),
  };
  session = s;
  set({ state: 'starting', phase: 'listening', transcript: '' });
  try {
    const audio = await openVoiceAudio();
    if (session !== s) return audio.close();
    s.audio = audio;
  } catch (e) {
    return failVoice(
      s,
      gt(e instanceof VoiceAudioError ? e.problem : 'realtime_audio_failed'),
    );
  }
  let socket: WebSocket;
  try {
    socket = await openCarSocket(
      `/ws/genai?lang=${encodeURIComponent(i18next.language)}`,
    );
  } catch {
    return failVoice(s, gt('realtime_open_failed'));
  }
  if (session !== s) return dropSocket(socket);
  s.socket = socket;
  socket.onmessage = ({ data }) => {
    if (session !== s) return;
    if (typeof data !== 'string') {
      if (get().state === 'live') s.audio?.play(data as ArrayBuffer);
      return;
    }
    let m: VoiceMessage;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    onControl(s, m);
  };
  socket.onerror = () => failVoice(s, gt('realtime_connect_failed'));
  socket.onclose = () => failVoice(s, gt('realtime_closed'));
}

/** From a press: the browser gives the microphone and speaker only then. */
export const toggleVoice = () => (session ? stopVoice() : start());

export function answerRequest(
  id: number,
  request: ContextRequest,
  share: boolean,
) {
  const s = session;
  if (!s || get().state !== 'live' || request.state !== 'asked') return;
  const sent = tell(s, {
    type: share ? 'confirm_context' : 'deny_context',
    token: request.token,
  });
  if (!sent) return;
  silence(s);
  patchMessage(id, { context: { ...request, state: 'answering' } });
}

onActionDone(({ type }, success) => {
  if (session && get().state === 'live')
    tell(session, { type: 'action_result', actionType: type, success });
});
onProviderChange(() => {
  stopAnswer(true);
  stopVoice();
});
