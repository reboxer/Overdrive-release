// Shared: the Assistant: a chat about the car, Trip Briefing, the AI provider with hands-free voice, and privacy.
import React, { useState } from 'react';
import { AppState } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { useOnFocus } from '@hooks/useOnFocus';
import Hero from '@components/layout/Hero';
import LineIcon from '@components/icons/LineIcon';
import TabbedPage from '@components/layout/TabbedPage';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import { useSignInGate } from '@auth/signInGate';
import AssistantBadge from './AssistantBadge';
import { gt, providerName } from './assistantText';
import { bt } from './briefing/briefingText';
import { forgetChat, stopAnswer } from './chat/chatStore';
import ChatTab from './chat/ChatTab';
import {
  loadPacks,
  loadRoutines,
  loadStatus,
  useGenAi,
  type AssistantTab,
} from './genAiStore';
import PrivacyTab from './provider/PrivacyTab';
import ProviderTab from './provider/ProviderTab';
import TripBriefingTab, { BriefingHero } from './briefing/TripBriefingTab';
import { saveTab, savedTab } from '@hooks/savedTab';
import { stopVoice } from './chat/voiceSession';
import { BotIcon } from '@components/icons/lucide';
const TABS: AssistantTab[] = ['assistant', 'briefing', 'provider', 'privacy'];
const isTab = (id: unknown): id is AssistantTab =>
  TABS.includes(id as AssistantTab);

function StateHero({ onConfigure }: { onConfigure: () => void }) {
  const t = useWebTokens();
  const { status: s, error } = useGenAi(
    useShallow(s => ({ status: s.status, error: s.error })),
  );
  const [title, desc, color] =
    error !== null
      ? [gt('state_unavailable'), error, t.bad]
      : !s
      ? [gt('loading'), gt('checking_runtime')]
      : !s.enabled
      ? [gt('state_off_title'), gt('state_off_desc')]
      : !s.configured
      ? [gt('state_setup_title'), gt('state_setup_desc'), t.warning]
      : [
          gt('ready_title', { provider: providerName(s.provider) }),
          gt('state_using', { model: s.model || gt('configured_model') }) +
            gt(
              s.availableWhileParked
                ? 'parked_available'
                : 'parked_on_only_desc',
            ),
          t.primary,
        ];
  return (
    <Hero
      icon={(size, usual) => (
        <LineIcon icon={BotIcon} size={size} color={color ?? usual} />
      )}
      title={title}
      desc={desc}
      toggle={
        <WButton secondary label={gt('configure')} onPress={onConfigure} />
      }
    />
  );
}

export default function AssistantScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const params = useRoute().params as { tab?: string } | undefined;
  const [tab, setTab] = useState<AssistantTab>(
    isTab(params?.tab) ? params.tab : savedTab('assistant', TABS),
  );
  const [voiceAt, setVoiceAt] = useState<number>();
  const move = (to: AssistantTab) => {
    // Measured again on the next visit.
    if (to !== 'provider') setVoiceAt(undefined);
    setTab(to);
  };
  const [seen, setSeen] = useState(params);
  if (params !== seen) {
    setSeen(params);
    if (isTab(params?.tab)) move(params.tab);
  }
  /** Where to scroll once the Provider tab is open; `key` tells a second wish from the first. */
  const [wish, setWish] = useState<{ part: 'top' | 'voice'; key: number }>();
  const go = (part: 'top' | 'voice') => () => {
    move('provider');
    setWish({ part, key: Date.now() });
  };
  const open = (id: AssistantTab) => {
    setWish(undefined);
    saveTab('assistant', id);
    move(id);
  };

  const signIn = useSignInGate(s => s.needed);
  useOnFocus(() => {
    if (signIn) return;
    loadStatus(true);
    loadRoutines();
    loadPacks();
  }, [signIn]);
  useOnFocus(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') return;
      stopAnswer(true);
      stopVoice();
    });
    return () => {
      sub.remove();
      stopVoice();
      // The conversation is only kept while the page is open.
      forgetChat();
    };
  });

  return (
    <TabbedPage
      header={
        <>
          {header}
          {tab === 'assistant' && <StateHero onConfigure={go('top')} />}
          {tab === 'briefing' && <BriefingHero />}
        </>
      }
      badge={<AssistantBadge />}
      tabs={TABS.map(id => ({
        id,
        label: id === 'briefing' ? bt('tab') : gt(`tab_${id}`),
      }))}
      active={tab}
      onChange={open}
      scrollTo={
        tab !== 'provider' || !wish
          ? undefined
          : wish.part === 'top'
          ? { y: 0, key: wish.key }
          : voiceAt !== undefined
          ? { y: voiceAt, key: wish.key }
          : undefined
      }
    >
      {tab === 'assistant' && <ChatTab />}
      {tab === 'briefing' && <TripBriefingTab onVoiceSettings={go('voice')} />}
      {tab === 'provider' && (
        <ProviderTab onSetUp={go('top')} onVoiceAt={setVoiceAt} />
      )}
      {tab === 'privacy' && <PrivacyTab />}
    </TabbedPage>
  );
}
