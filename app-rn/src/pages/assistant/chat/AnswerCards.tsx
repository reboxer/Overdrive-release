// Shared: what an answer brings with it: records found, a draft, shared automations, an action to confirm, or a
// question about sharing data.
import { num } from '@i18n/number';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import i18next from 'i18next';
import type { HistoryResult } from '@api/endpoints/genAi';
import { dayAndTime } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import SearchSuggestions from './SearchSuggestions';
import { gt, sourceName } from '../assistantText';
import { addShared, runAction, saveDraft, type ChatMessage } from './chatStore';
import {
  AiButton,
  Actions,
  Detail,
  Meta,
  ResultCard,
  SafetyNote,
} from '../parts';
import { answerRequest, useVoice } from './voiceSession';

const oneDigit = (n: number) => num(n, 0, 1);
const known = (n: number | undefined): n is number =>
  n != null && Number.isFinite(Number(n));

const EVENTS: Record<string, string> = {
  sentry: 'sentry',
  proximity: 'proximity',
  replay: 'replay',
  normal: 'normal',
  oemDashcam: 'oem_dashcam',
};

/** The car's word for it, unless the app has a better one. */
function eventWord(key: string, value: string): string {
  const full = `events.${key}_${value.toLowerCase()}`;
  return i18next.exists(full) ? tr(full) : value.replace(/_/g, ' ');
}

function historyTitle(r: HistoryResult): string {
  if (r.kind === 'trip') return gt('history_trip');
  if (r.kind === 'charging')
    return gt(r.isDc ? 'history_dc_charging' : 'history_charging');
  if (!r.type) return gt('history_recording_event');
  return EVENTS[r.type]
    ? gt(`history_event_${EVENTS[r.type]}`)
    : gt('history_event', { type: r.type });
}

function historyDetail(r: HistoryResult): string {
  const parts: string[] = [];
  const add = (n: number | undefined, key: string) =>
    known(n) && parts.push(gt(key, { value: oneDigit(n) }));
  if (r.kind === 'trip') {
    add(r.distanceKm, 'history_km');
    add(r.energyUsedKwh, 'history_kwh');
    if (known(r.overallScore))
      parts.push(gt('history_score', { score: Math.round(r.overallScore) }));
  } else if (r.kind === 'charging') {
    add(r.energyAdded, 'history_kwh');
    add(r.peakPower, 'history_kw_peak');
    if (known(r.startSoc) && known(r.endSoc))
      parts.push(`${Math.round(r.startSoc)}% → ${Math.round(r.endSoc)}%`);
  } else {
    if (r.peakSeverity) parts.push(eventWord('severity', r.peakSeverity));
    if (r.peakProximity && r.peakProximity.toUpperCase() !== 'UNKNOWN')
      parts.push(eventWord('proximity', r.peakProximity));
    const seen =
      (r.personCount ?? 0) +
      (r.vehicleCount ?? 0) +
      (r.bikeCount ?? 0) +
      (r.animalCount ?? 0);
    if (seen > 0) parts.push(gt('history_detected', { count: seen }));
  }
  return parts.join(' · ');
}

function historyMeta(r: HistoryResult): string {
  const at = Number(r.timestamp || r.startTime || 0);
  const place =
    typeof r.place === 'string'
      ? r.place
      : r.place?.short || r.place?.medium || r.placeLabel;
  return [at > 0 && dayAndTime(at), place].filter(Boolean).join(' · ');
}

function historyRoute({ kind, id }: HistoryResult): string | null {
  const text = String(id ?? '');
  if (kind === 'event')
    return /^[a-f0-9]{32}$/i.test(text) ? 'recordings' : null;
  if (!/^\d+$/.test(text)) return null;
  return kind === 'trip' ? 'trips' : 'charging';
}

function History({ message }: { message: ChatMessage }) {
  const navigation = useNavigation();
  const { historyResults = [], historyMeta: about } = message;
  return (
    <>
      {historyResults.slice(0, 10).map((r, i) => {
        const route = historyRoute(r);
        return (
          <ResultCard
            key={i}
            raised
            title={historyTitle(r)}
            detail={historyDetail(r)}
            meta={historyMeta(r)}
          >
            {route && (
              <Actions>
                <AiButton
                  secondary
                  label={gt('history_open_details')}
                  onPress={() =>
                    navigation.navigate(
                      ...([route, { id: String(r.id) }] as never),
                    )
                  }
                />
              </Actions>
            )}
          </ResultCard>
        );
      })}
      {about?.truncated && <Meta text={gt('history_capped')} />}
      {about?.warnings?.slice(0, 3).map((w, i) => (
        <Meta key={i} text={w} />
      ))}
    </>
  );
}

function Sources({ message }: { message: ChatMessage }) {
  const t = usePageColors();
  const { citations = [], searchSuggestions = [] } = message.grounding!;
  const links = citations.filter(c => /^https?:\/\//.test(c.url ?? ''));
  return (
    <View style={styles.sources}>
      {links.length > 0 && (
        <View style={styles.links}>
          {links.map((c, i) => (
            <Text
              key={i}
              accessibilityRole="link"
              onPress={() => openUrl(c.url!)}
              style={[
                styles.link,
                {
                  color: t.primary,
                  backgroundColor: t.primarySoft,
                  fontSize: sizes.fs.caption,
                },
              ]}
            >
              {c.title || c.url}
            </Text>
          ))}
        </View>
      )}
      {searchSuggestions.map((html, i) => (
        <SearchSuggestions key={i} html={html} />
      ))}
    </View>
  );
}

function Draft({ message }: { message: ChatMessage }) {
  const navigation = useNavigation();
  const { automation = {}, saved } = message.draft!;
  const { triggers = [], conditions = [], actions = [] } = automation;
  return (
    <ResultCard
      raised
      title={automation.name || gt('draft_title')}
      meta={gt('draft_counts', {
        triggers: triggers.length,
        conditions: conditions.length,
        actions: actions.length,
      })}
    >
      {actions.length > 0 && (
        <Detail
          text={gt('actions_prefix', {
            list: actions
              .slice(0, 6)
              .map(a => a.type || 'action')
              .join(', '),
          })}
        />
      )}
      <SafetyNote
        text={gt(saved ? 'draft_saved_manual' : 'draft_not_active')}
      />
      <Actions>
        {!saved && (
          <AiButton
            label={gt(message.savingDraft ? 'saving' : 'save_manual_draft')}
            disabled={message.savingDraft}
            onPress={() => saveDraft(message)}
          />
        )}
        <AiButton
          secondary
          label={gt('open_automations')}
          onPress={() => navigation.navigate('automations' as never)}
        />
      </Actions>
    </ResultCard>
  );
}

function Shared({ message }: { message: ChatMessage }) {
  return (
    <>
      {message.communityResults!.slice(0, 5).map(item => {
        const added = message.added?.includes(item.id);
        const adding = message.adding === item.id;
        const rating = item.ratingAvg ?? 0;
        return (
          <ResultCard
            key={item.id}
            raised
            title={item.name || gt('community_automation')}
            detail={item.description}
            meta={
              (rating > 0 ? `${oneDigit(rating)}★ · ` : '') +
              gt('community_downloads', { count: item.downloadCount ?? 0 })
            }
          >
            <Actions>
              <AiButton
                secondary
                label={gt(
                  added ? 'added_disabled' : adding ? 'adding' : 'add_disabled',
                )}
                disabled={added || !!message.adding}
                onPress={() => addShared(message, item)}
              />
            </Actions>
          </ResultCard>
        );
      })}
    </>
  );
}

function Proposal({ message }: { message: ChatMessage }) {
  const p = message.actionProposal!;
  const shade =
    p.operation === 'open'
      ? gt('open_sunshade')
      : p.operation === 'close'
      ? gt('close_sunshade')
      : gt('proposal_sunshade', { operation: p.operation ?? '' });
  const zone = p.zone === 1 ? 'driver' : p.zone === 2 ? 'passenger' : 'both';
  const [title, detail] =
    p.type === 'climate_temperature'
      ? [gt('set_cabin_temp'), `${p.temperatureC} °C · ${gt(`zone_${zone}`)}`]
      : p.type === 'sunshade'
      ? [shade, shade]
      : [gt('run_automation'), p.automationName || gt('saved_automation')];
  const running = message.action === 'running';
  return (
    <ResultCard raised title={title} detail={detail}>
      <SafetyNote
        text={(!running && message.actionResult) || gt('confirm_hint')}
      />
      {message.action !== 'done' && (
        <Actions>
          <AiButton
            label={gt(running ? 'running' : 'confirm_run')}
            disabled={running}
            onPress={() => runAction(message)}
          />
        </Actions>
      )}
    </ResultCard>
  );
}

function Sharing({ message }: { message: ChatMessage }) {
  const live = useVoice(s => s.state === 'live');
  const request = message.context!;
  const { state, query } = request;
  const open = state === 'asked' || state === 'answering';
  const locked = state === 'answering' || !live;
  return (
    <ResultCard
      raised
      title={gt('share_once')}
      detail={
        sourceName(request.mode) +
        (query ? ` · ${gt('voice_request', { query })}` : '')
      }
    >
      <SafetyNote
        text={gt(
          open
            ? 'share_until_approve'
            : state === 'shared'
            ? 'shared_once_ok'
            : 'no_vehicle_shared',
        )}
      />
      {open && (
        <Actions>
          <AiButton
            label={gt(state === 'answering' ? 'sharing' : 'share_once_btn')}
            disabled={locked}
            onPress={() => answerRequest(message.id, request, true)}
          />
          <AiButton
            secondary
            label={gt(live ? 'not_now' : 'voice_session_ended')}
            disabled={locked}
            onPress={() => answerRequest(message.id, request, false)}
          />
        </Actions>
      )}
    </ResultCard>
  );
}

export default function AnswerCards({ message }: { message: ChatMessage }) {
  return (
    <View style={styles.cards}>
      {message.draft && <Draft message={message} />}
      {!!message.communityResults?.length && <Shared message={message} />}
      {!!message.historyResults?.length && <History message={message} />}
      {message.actionProposal && <Proposal message={message} />}
      {message.context && <Sharing message={message} />}
      {message.grounding && <Sources message={message} />}
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { alignSelf: 'stretch' },
  sources: { marginTop: 10, gap: 8 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  link: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '600',
  },
});
