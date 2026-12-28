// Browser: the microphone and speaker for a spoken conversation.
import { MicrophoneError, openMicrophone } from './microphone';
import {
  VoiceAudioError,
  type VoiceAudio,
  type VoiceAudioProblem,
} from './voiceAudioTypes';

const PROBLEMS: Partial<Record<string, VoiceAudioProblem>> = {
  denied: 'mic_denied',
  unavailable: 'mic_unavailable',
  activate_failed: 'mic_start_failed',
  start_failed: 'mic_start_failed',
};
const translated = (e: unknown) =>
  new VoiceAudioError(
    (e instanceof MicrophoneError && PROBLEMS[e.problem]) || 'mic_unsupported',
  );

/** Must be called straight from a press: browsers only let a press start sound. */
export async function openVoiceAudio(): Promise<VoiceAudio> {
  if (typeof AudioContext === 'undefined')
    throw new VoiceAudioError('no_realtime_audio');
  const speaker = new AudioContext();
  speaker.resume().catch(() => undefined);
  const microphone = await openMicrophone().catch(e => {
    speaker.close().catch(() => undefined);
    throw translated(e);
  });
  let rate = 24000;
  let endsAt = 0;
  // The answer being heard: when it began and how long it is so far, in seconds.
  let began = 0;
  let length = 0;
  const waiting = new Set<AudioBufferSourceNode>();
  const heard = () =>
    began
      ? Math.max(0, Math.min(length, speaker.currentTime - began)) * 1000
      : 0;
  const newAnswer = () => {
    began = 0;
    length = 0;
  };
  const silence = async () => {
    const ms = Math.floor(heard());
    waiting.forEach(s => {
      s.stop();
      s.disconnect();
    });
    waiting.clear();
    endsAt = 0;
    newAnswer();
    return ms;
  };
  return {
    start: async (inputRate, outputRate, onSound) => {
      rate = outputRate;
      await microphone.start(onSound, inputRate).catch(e => {
        throw translated(e);
      });
    },
    play: buffer => {
      const pcm = new Int16Array(buffer);
      if (!pcm.length || speaker.state === 'closed') return;
      const packet = speaker.createBuffer(1, pcm.length, rate);
      const samples = packet.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768;
      const source = speaker.createBufferSource();
      source.buffer = packet;
      source.connect(speaker.destination);
      source.onended = () => {
        source.disconnect();
        waiting.delete(source);
      };
      waiting.add(source);
      const at = Math.max(speaker.currentTime + 0.06, endsAt);
      source.start(at);
      began ||= at;
      length += packet.duration;
      endsAt = at + packet.duration;
    },
    newAnswer,
    silence,
    close: () => {
      microphone.close();
      silence();
      speaker.close().catch(() => undefined);
    },
  };
}
