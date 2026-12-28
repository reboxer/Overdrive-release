// Shared: the conversation with the Assistant. It lives in memory only and is gone once the page is left.
import { create } from 'zustand';
import i18next from 'i18next';
import { dropSocket, openCarSocket } from '@api/carSocket';
import {
  genAi,
  type ActionProposal,
  type ChatReply,
  type ChatRequest,
} from '@api/endpoints/genAi';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { askedToSignIn } from '@auth/signInGate';
import { gt, reasonOf } from '../assistantText';
import { loadStatus, useGenAi } from '../genAiStore';

const KEPT = 20;

/** The spoken assistant asks to see some of the car's data once. */
export interface ContextRequest {
  token: string;
  mode: string;
  query: string;
  state: 'asked' | 'answering' | 'shared' | 'refused';
}

export interface ChatMessage extends Omit<ChatReply, 'text' | 'needsInput'> {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  /** Still being written. */
  pending?: boolean;
  /** What happened to the proposed action. */
  action?: 'running' | 'done' | 'failed';
  actionResult?: string;
  /** Shared automations added from this answer, and the one on its way. */
  added?: string[];
  adding?: string;
  savingDraft?: boolean;
  context?: ContextRequest;
}

interface ChatState {
  messages: ChatMessage[];
  input: string;
  mode: string;
  /** Goes up when the input should take the keyboard. */
  focus: number;
  busy: boolean;
  /** The answer on its way can be stopped. */
  stoppable: boolean;
}

export const useChat = create<ChatState>(() => ({
  messages: [],
  input: '',
  mode: 'general',
  focus: 0,
  busy: false,
  stoppable: false,
}));

const { getState: get, setState: set } = useChat;

let nextId = 1;
export function addMessage(message: Omit<ChatMessage, 'id'>): number {
  const id = nextId++;
  set(s => ({ messages: [...s.messages, { id, ...message }].slice(-KEPT) }));
  return id;
}
export const patchMessage = (id: number, patch: Partial<ChatMessage>) =>
  set(s => ({
    messages: s.messages.map(m => (m.id === id ? { ...m, ...patch } : m)),
  }));

export const typeMessage = (input: string) => set({ input });

/** What a quick action puts in the input: its text, some with room to go on typing. */
const OPEN_ENDED = [
  'vehicle_history',
  'vehicle_action',
  'automation_draft',
  'community_search',
];

export async function pickQuickAction(mode: string, chip: string) {
  if (mode === 'diagnostic_logs') {
    const sure = await confirm({
      title: gt('confirm_continue'),
      message: gt('confirm_diagnostic_logs'),
      confirmLabel: tr('common.confirm'),
      cancelLabel: gt('cancel'),
    });
    if (!sure) return;
  }
  const prompt = gt(`${chip}_prompt`).trim();
  set(s => ({
    mode,
    input: OPEN_ENDED.includes(mode) ? `${prompt} ` : prompt,
    focus: s.focus + 1,
  }));
}

// ---- One answer at a time ----
interface Answer {
  id: number;
  socket: WebSocket | null;
}
let current: Answer | null = null;

const newRequestId = () =>
  `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function finish(answer: Answer, reply: ChatReply) {
  if (current !== answer) return;
  current = null;
  const { text, needsInput, mode, ...rest } = reply;
  const said = get().messages.find(m => m.id === answer.id);
  patchMessage(answer.id, {
    ...rest,
    pending: false,
    content: text || said?.content || '',
    mode: mode || said?.mode,
  });
  set({
    busy: false,
    stoppable: false,
    mode: needsInput ? mode || said?.mode || 'general' : 'general',
  });
  loadStatus(true);
}

/** Keeps what was already said. */
function fail(
  answer: Answer,
  reason: string,
  words = 'could_not_complete',
  nextMode = 'general',
) {
  if (current !== answer) return;
  current = null;
  const said = get().messages.find(m => m.id === answer.id)?.content;
  patchMessage(answer.id, {
    pending: false,
    content: said || gt(words, { error: reason }),
  });
  set({ busy: false, stoppable: false, mode: nextMode });
  loadStatus(true);
}

/** Written word by word over a connection; over one request when that can't be opened. */
async function stream(answer: Answer, request: ChatRequest) {
  const whole = () =>
    genAi.chat(request).then(
      reply => finish(answer, reply),
      e => {
        askedToSignIn(e);
        fail(answer, reasonOf(e));
      },
    );
  let socket: WebSocket;
  try {
    socket = await openCarSocket('/ws/genai/chat');
  } catch {
    if (current === answer) await whole();
    return;
  }
  if (current !== answer) return dropSocket(socket);
  answer.socket = socket;
  let started = false;
  socket.onopen = () => socket.send(JSON.stringify(request));
  socket.onmessage = ({ data }) => {
    let m: ChatReply & { type?: string; error?: string };
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m.type === 'start') {
      started = true;
    } else if (m.type === 'delta') {
      started = true;
      const said = get().messages.find(x => x.id === answer.id)?.content ?? '';
      patchMessage(answer.id, { content: said + (m.text ?? '') });
    } else if (m.type === 'done' || m.type === 'error') {
      dropSocket(socket);
      const { type, error, ...reply } = m;
      if (type === 'done') finish(answer, reply);
      else fail(answer, error || gt('chat_request_failed'));
    }
  };
  // A failed connection closes too.
  socket.onclose = () => {
    if (current !== answer) return;
    answer.socket = null;
    if (started) fail(answer, gt('chat_stream_closed'));
    else whole();
  };
}

export function send() {
  const { input, busy, mode } = get();
  const text = input.trim();
  const { status } = useGenAi.getState();
  if (busy || !text || !status?.enabled || !status.configured) return;
  addMessage({ role: 'user', content: text });
  const request: ChatRequest = {
    messages: get().messages.map(({ role, content }) => ({ role, content })),
    mode,
    requestId: newRequestId(),
    language: i18next.language,
  };
  const whole = mode === 'vehicle_history' || mode === 'automation_draft';
  const answer: Answer = {
    id: addMessage({ role: 'assistant', content: '', mode, pending: true }),
    socket: null,
  };
  current = answer;
  set({ input: '', busy: true, stoppable: !whole });
  if (mode === 'vehicle_history')
    genAi.searchHistory(request).then(
      reply => finish(answer, reply),
      e => fail(answer, reasonOf(e), 'history_search_failed'),
    );
  else if (mode === 'automation_draft')
    genAi.draftAutomation(request).then(
      reply => finish(answer, reply),
      // Another try is another draft.
      e => fail(answer, reasonOf(e), 'could_not_complete', mode),
    );
  else stream(answer, request);
}

export function stopAnswer(quiet = false) {
  const answer = current;
  if (!answer) return;
  current = null;
  if (answer.socket?.readyState === 1)
    answer.socket.send(JSON.stringify({ type: 'cancel' }));
  dropSocket(answer.socket);
  const said = get().messages.find(m => m.id === answer.id)?.content;
  if (said) patchMessage(answer.id, { pending: false });
  else set(s => ({ messages: s.messages.filter(m => m.id !== answer.id) }));
  set({ busy: false, stoppable: false, mode: 'general' });
  if (!quiet) showToast(gt('stopped'), 'info');
}

export function forgetChat() {
  stopAnswer(true);
  set({ messages: [], input: '', mode: 'general' });
}

// ---- What an answer offers to do ----
let tellVoice = (_: ActionProposal, __: boolean) => {};
/** The spoken assistant is told how an action went. */
export const onActionDone = (tell: typeof tellVoice) => {
  tellVoice = tell;
};

export async function runAction(message: ChatMessage) {
  const proposal = message.actionProposal;
  if (!proposal || message.action === 'running' || message.action === 'done')
    return;
  patchMessage(message.id, { action: 'running' });
  let ok = true;
  let result = gt(
    proposal.type === 'climate_temperature' || proposal.type === 'sunshade'
      ? 'vehicle_cmd_accepted'
      : 'automation_accepted',
  );
  try {
    await genAi.execute(proposal);
  } catch (e) {
    askedToSignIn(e);
    ok = false;
    result = gt('could_not_run', { error: reasonOf(e) });
  }
  patchMessage(message.id, {
    action: ok ? 'done' : 'failed',
    actionResult: result,
  });
  showToast(result, ok ? 'success' : 'error');
  tellVoice(proposal, ok);
}

export async function saveDraft(message: ChatMessage) {
  const { draft } = message;
  if (!draft || message.savingDraft) return;
  const sure = await confirm({
    title: gt('save_manual_draft'),
    message: gt('confirm_save_draft'),
    confirmLabel: gt('save_manual_draft'),
    cancelLabel: gt('cancel'),
  });
  if (!sure) return;
  patchMessage(message.id, { savingDraft: true });
  try {
    await genAi.commitDraft(draft.automation);
    patchMessage(message.id, { draft: { ...draft, saved: true } });
    showToast(gt('draft_saved'), 'success');
  } catch (e) {
    if (!askedToSignIn(e)) showToast(reasonOf(e), 'error');
  } finally {
    patchMessage(message.id, { savingDraft: false });
  }
}

export async function addShared(
  message: ChatMessage,
  item: { id: string; name?: string },
) {
  if (message.adding) return;
  const sure = await confirm({
    title: gt('add_disabled'),
    message: gt('confirm_import', { name: item.name || gt('this_automation') }),
    confirmLabel: gt('add_disabled'),
    cancelLabel: gt('cancel'),
  });
  if (!sure) return;
  patchMessage(message.id, { adding: item.id });
  try {
    await genAi.importShared(item.id);
    patchMessage(message.id, { added: [...(message.added ?? []), item.id] });
    showToast(gt('community_added'), 'success');
  } catch (e) {
    if (!askedToSignIn(e)) showToast(reasonOf(e), 'error');
  } finally {
    patchMessage(message.id, { adding: undefined });
  }
}
