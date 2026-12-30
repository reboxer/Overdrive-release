// Shared: the messages so far.
import React, { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import AnswerCards from './AnswerCards';
import { gt, sourceName } from '../assistantText';
import { useChat, type ChatMessage } from './chatStore';
import { Meta } from '../parts';
import RichText from './RichText';
import { usePageSize } from '@components/layout/pageSize';
import { MessageSquareIcon } from '@components/icons/lucide';
import Dot from '@components/feedback/Dot';
import { LIVE_DOT } from '@components/motion/motion';

// Providers name the same counts differently.
const INPUT = [
  'input_tokens',
  'total_input_tokens',
  'prompt_tokens',
  'inputTokenCount',
  'promptTokenCount',
];
const OUTPUT = [
  'output_tokens',
  'total_output_tokens',
  'completion_tokens',
  'outputTokenCount',
  'candidatesTokenCount',
];
const TOTAL = ['total_tokens', 'totalTokenCount'];

function usageText(usage: ChatMessage['usage']): string {
  if (!usage) return '';
  const part = (keys: string[], name: string) => {
    const key = keys.find(k => typeof usage[k] === 'number' && usage[k] >= 0);
    return key ? gt(name, { count: Math.round(usage[key]) }) : '';
  };
  const parts =
    [part(INPUT, 'usage_input'), part(OUTPUT, 'usage_output')]
      .filter(Boolean)
      .join(' · ') || part(TOTAL, 'usage_total');
  return parts && gt('usage_tokens', { parts });
}

function answerText(m: ChatMessage): string {
  if (m.mode !== 'community_search') return m.content;
  const n = m.communityResults?.length ?? 0;
  // A failed search still says why.
  if (!n && !m.communityResults) return m.content;
  return n === 0
    ? gt('no_community')
    : n === 1
    ? gt('community_found_one')
    : gt('community_found', { count: n });
}

const Message = React.memo(function MessageRow({
  message: m,
}: {
  message: ChatMessage;
}) {
  const t = usePageColors();
  const mine = m.role === 'user';
  const fs = sizes.fs.body;
  const plain = { fontSize: fs, lineHeight: fs * 1.5 };
  const usage = m.pending ? '' : usageText(m.usage);
  return (
    <View style={[styles.row, mine ? styles.end : styles.start]}>
      <View
        style={[
          styles.bubble,
          mine
            ? [styles.mine, { backgroundColor: t.primary }]
            : [styles.theirs, { backgroundColor: t.well }],
        ]}
      >
        {!mine && !m.pending && m.mode && m.mode !== 'general' && (
          <Text
            style={[
              styles.source,
              {
                color: t.primary,
                backgroundColor: t.primarySoft,
                fontSize: sizes.fs.caption,
              },
            ]}
          >
            {sourceName(m.mode)}
          </Text>
        )}
        {mine ? (
          <Text selectable style={[plain, { color: t.onPrimary }]}>
            {m.content}
          </Text>
        ) : m.pending ? (
          <View style={styles.pending}>
            <Dot color={t.primary} size={6} motion={LIVE_DOT} />
            <Text style={[plain, styles.shrink, { color: t.onSurfaceVariant }]}>
              {m.content || gt('thinking_ellipsis')}
            </Text>
          </View>
        ) : (
          <RichText text={answerText(m)} />
        )}
        {!mine && !m.pending && <AnswerCards message={m} />}
        {!!usage && <Meta text={usage} />}
      </View>
    </View>
  );
});

function Empty() {
  const t = usePageColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: t.primarySoft }]}>
        <LineIcon icon={MessageSquareIcon} size={28} color={t.primary} />
      </View>
      <Text
        style={[
          styles.emptyTitle,
          { color: t.onSurface, fontSize: sizes.fs.title },
        ]}
      >
        {gt('empty_title')}
      </Text>
      <Text
        style={[
          styles.emptyText,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {gt('empty_desc')}
      </Text>
    </View>
  );
}

export default function Conversation() {
  const messages = useChat(s => s.messages);
  const scroll = useRef<ScrollView>(null);
  const { width, height } = usePageSize();
  const tall =
    width <= 900 ? Math.max(180, height - 480) : clamp(height * 0.48, 300, 720);
  // Apart from the list, which keeps its scroll position when it empties.
  if (!messages.length)
    return (
      <View style={[styles.fill, { height: tall }]}>
        <Empty />
      </View>
    );
  return (
    <ScrollView
      ref={scroll}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      accessibilityLiveRegion="polite"
      // Slightly later: at once, it still scrolls to the end of the old text (car).
      onContentSizeChange={() =>
        setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 100)
      }
      style={{ height: tall }}
    >
      {messages.map(m => (
        <Message key={m.id} message={m} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { justifyContent: 'center' },
  row: { marginVertical: 12 },
  start: { alignItems: 'flex-start' },
  end: { alignItems: 'flex-end' },
  bubble: {
    maxWidth: 680,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  mine: { borderBottomEndRadius: 6 },
  theirs: { borderBottomStartRadius: 6 },
  source: {
    alignSelf: 'flex-start',
    marginBottom: 8,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '600',
  },
  pending: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  shrink: { flexShrink: 1 },
  empty: { alignItems: 'center', padding: 16 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontWeight: '600', textAlign: 'center' },
  emptyText: { marginTop: 6, maxWidth: 420, textAlign: 'center' },
});
