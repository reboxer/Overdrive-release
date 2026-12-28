// Shared: keeps "Now" fresh while the form shows a signal; otherwise the car isn't asked.
import { useRead } from '@hooks/useRead';
import {
  readSignals,
  useAutomations,
} from '@features/automations/automationsStore';
import type { Step } from '@api/endpoints/automation';

const names = (steps: Step[] | undefined): boolean =>
  !!steps?.some(
    s =>
      !!s.variables?.event ||
      [s.value, ...Object.values(s.variables ?? {})].some(v =>
        String(v ?? '').startsWith('${signal:'),
      ) ||
      names(s.childActions) ||
      names(s.elseActions),
  );

function Poll() {
  useRead(['signals'], readSignals, { every: 3000 });
  return null;
}

export default function SignalPoll() {
  const shown = useAutomations(({ tab, draft, groupDraft }) =>
    tab === 'groups'
      ? names(groupDraft?.actions)
      : [
          draft.triggers,
          draft.conditions,
          draft.actions,
          draft.elseActions,
          ...(draft.conditionGroups ?? []).map(g => g.conditions),
        ].some(names),
  );
  return shown ? <Poll /> : null;
}
