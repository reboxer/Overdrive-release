// Browser: the AI summary and the module warnings; each shows only when there is something to say.
import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { FaultModule } from '@api/endpoints/moduleFaults';
import { tr } from '@i18n/useT';
import { ago } from './format';
import { CardHead, Ico } from './parts';
import type { Insight } from './reads';
import { BotIcon, ChevronDownIcon } from '@components/icons/lucide';

/** Four lines; a click shows it all. */
export function InsightCard({ insight }: { insight: Insight }) {
  const [open, setOpen] = useState(false);
  const age = ago(insight.createdAt);
  const model = insight.model?.trim();
  return (
    <button
      type="button"
      className={`db-card db-insight ${open ? 'open' : ''}`}
      aria-expanded={open}
      title={tr(`dashboard.ai_insight_${open ? 'collapse' : 'show_full'}`)}
      onClick={() => setOpen(!open)}
    >
      <div className="db-insight-head">
        <div className="db-insight-icon">
          <Ico d={BotIcon} size={22} />
        </div>
        <span>{tr('dashboard.ai_insight_kicker')}</span>
        <div className="db-insight-arrow">
          <Ico d={ChevronDownIcon} size={20} />
        </div>
      </div>
      <strong>
        {insight.title?.trim() || tr('dashboard.ai_insight_default_title')}
      </strong>
      <p>{insight.text}</p>
      <small>{model ? `${age} · ${model}` : age}</small>
    </button>
  );
}

function faultText(m: FaultModule): string {
  const readings = (m.readings ?? [])
    .filter(r => r?.status === 'warning')
    .map(r => r.label || r.id)
    .filter(Boolean)
    .join(', ');
  const name = m.name || m.id || '--';
  return readings ? `${name}: ${readings}` : name;
}

export function FaultsCard({ faults }: { faults: FaultModule[] }) {
  const navigation = useNavigation();
  const count = faults.length;
  return (
    <section className="db-card db-faults" aria-live="polite">
      <CardHead
        kicker={tr('moduleFaults.dashboard_kicker')}
        title={tr('moduleFaults.dashboard_title')}
        end={<span>{count}</span>}
      />
      <p>{tr('moduleFaults.dashboard_warning_count', { count })}</p>
      <ul>
        {faults.map((m, i) => (
          <li key={m.id ?? i}>{faultText(m)}</li>
        ))}
      </ul>
      <button
        type="button"
        className="db-link"
        onClick={() => navigation.navigate('moduleFaults' as never)}
      >
        {tr('moduleFaults.dashboard_details')}
      </button>
    </section>
  );
}
