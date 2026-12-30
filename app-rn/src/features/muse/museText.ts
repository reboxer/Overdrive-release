// Shared: Muse's words: its links, tokens, tools and calls.
import type {
  MuseCall,
  MuseStatus,
  MuseToken,
  MuseTool,
} from '@api/endpoints/muse';
import type { BadgeState } from '@components/feedback/StatusBadge';
import { dateFormat } from '@i18n/formats';
import { tr } from '@i18n/useT';

export const say = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`muse.${key}`, vars);

const DAY_S = 86400;
const LINK_NAMES: Record<string, string> = {
  zrok: 'zrok',
  cloudflared: 'Cloudflare',
  tailscale: 'Tailscale',
};
const TOOL_NAME = /^[a-z][a-z0-9_]{2,47}$/;

const nowSec = () => Math.floor(Date.now() / 1000);

/** Host of an http(s) link, with its port unless it is 443; '' for anything else. */
export function hostOf(url = ''): string {
  const found = /^\s*https?:\/\/(?:[^/?#@\s]*@)?([^/?#\s]+)/i.exec(url);
  const host = found?.[1]?.toLowerCase().replace(/:443$/, '') ?? '';
  return /^((?:[a-z0-9-]+\.)*[a-z0-9-]+|\[[0-9a-f:.]+\])(?::\d{1,5})?$/.test(
    host,
  )
    ? host
    : '';
}

export const mcpUrl = (host: string) => (host ? `https://${host}/mcp` : '');

export const guideUrl = (s: MuseStatus | null) =>
  /^https:\/\//i.test(s?.guideUrl ?? '')
    ? s!.guideUrl!
    : 'https://overdrive-5lc.pages.dev/guide/muse/';

export const setupText = (host: string, s: MuseStatus | null) =>
  say('setup_prompt', { host, guide: guideUrl(s) });

export const linkName = (kind = '') =>
  kind === 'local' ? say('link_local') : LINK_NAMES[kind] ?? '';

/** What an agent wrote, without control or direction characters, and not too long. */
export function plain(text: unknown, most: number): string {
  if (typeof text !== 'string') return '';
  const s = text
    .replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > most ? `${s.slice(0, most - 1)}…` : s;
}

const word = (text = '') => text.replace(/[^A-Za-z0-9_]/g, '').slice(0, 32);

/** "5 min ago"; '' when never. */
export function ago(sec: number | undefined, now = nowSec()): string {
  if (!sec) return '';
  const s = Math.max(0, now - sec);
  if (s < 60) return say('ago_now');
  if (s < 3600) return say('ago_min', { n: Math.floor(s / 60) });
  if (s < DAY_S) return say('ago_h', { n: Math.floor(s / 3600) });
  return say('ago_d', { n: Math.floor(s / DAY_S) });
}

const day = (sec: number) =>
  dateFormat({ day: 'numeric', month: 'short', year: 'numeric' }).format(
    sec * 1000,
  );

export const tokensOf = (s: MuseStatus | null) => s?.tokens ?? [];
export const mostTokens = (s: MuseStatus | null) => s?.maxTokens || 10;
export const tokenLabel = (tok: MuseToken) =>
  plain(tok.label, 40) || say('default_label');
export const expired = (tok: MuseToken, now = nowSec()) =>
  !!tok.expiresSec && tok.expiresSec <= now;
/** A token that works and may control the car. */
export const canControl = (tok: MuseToken) =>
  tok.scope === 'control' && !expired(tok);

export function tokenLines(tok: MuseToken): string[] {
  const life = [
    tok.createdSec && say('token_created', { date: day(tok.createdSec) }),
    !tok.expiresSec
      ? say('token_never_expires')
      : expired(tok)
      ? say('token_expired')
      : say('token_expires', { date: day(tok.expiresSec) }),
  ];
  const link = linkName(tok.lastUsedLink);
  const used = ago(tok.lastUsedSec);
  return [
    life.filter(Boolean).join(' · '),
    !used
      ? say('token_unused')
      : link
      ? say('token_used_via', { ago: used, link })
      : say('token_used', { ago: used }),
  ];
}

export function toolTitle(name: string, tools: MuseTool[] | null): string {
  // Not one of ours: never looked up in the texts.
  if (!TOOL_NAME.test(name)) return word(name) || say('method_unknown');
  const key = `muse.tool.${name}`;
  const text = tr(key);
  return text === key ? tools?.find(x => x.name === name)?.title ?? name : text;
}

export function toolDesc(name: string): string {
  const key = `muse.tool_desc.${name}`;
  const text = TOOL_NAME.test(name) ? tr(key) : key;
  return text === key ? '' : text;
}

const REFUSED = [
  'disabled',
  'scope_denied',
  'control_disabled',
  'stepup_required',
  'rate_limited',
  'invalid_token',
  'off_link',
  'too_large',
  'origin',
];
const WARNED = [
  'car_unavailable',
  'car_asleep',
  'not_supported',
  'invalid_argument',
  'not_found',
  'busy',
];
const FAILED = ['failed', 'not_saved', 'internal'];

/** How a call ended. */
export function outcome(call: MuseCall): { state: BadgeState; text: string } {
  if (call.ok) return { state: 'active', text: say('outcome_ok') };
  const code = call.code === 'unauthorized' ? 'invalid_token' : call.code ?? '';
  const known = [...REFUSED, ...WARNED, ...FAILED].includes(code);
  return {
    state: known && !FAILED.includes(code) ? 'inactive' : 'errored',
    text: known ? say(`code_${code}`) : word(code) || say('code_internal'),
  };
}

/** The tool, or what else was asked. */
export function callTitle(call: MuseCall, tools: MuseTool[] | null): string {
  if (call.tool) return toolTitle(call.tool, tools);
  if (call.m === 'initialize') return say('method_initialize');
  if (call.m === 'tools/list') return say('method_tools_list');
  if (call.m === 'http') return say('method_http');
  return word(call.m?.replace(/\//g, '_')) || say('method_unknown');
}

/** When (the date after a day), with which token, over which link. */
export function callLine(call: MuseCall): string {
  const at = call.t ?? 0;
  const sec = at > 1e11 ? Math.floor(at / 1000) : at;
  const now = nowSec();
  const date = dateFormat({
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return [
    sec && (now - sec < DAY_S ? ago(sec, now) : date.format(sec * 1000)),
    plain(call.label, 60) || (call.id && say('default_label')),
    linkName(call.link),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** For the pages that lead here. */
export function summary(s: MuseStatus): string {
  const n = tokensOf(s).length;
  if (!s.enabled) return say('summary_off');
  if (n === 0) return say('summary_on_none');
  return n === 1 ? say('summary_on_one') : say('summary_on_many', { n });
}
