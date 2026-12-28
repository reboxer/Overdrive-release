// Browser: the Dashboard's Charging card.
import React from 'react';
import { useNavigation } from '@react-navigation/native';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';
import { useDash } from './dashStore';
import { above, chargePower, duration, percent, sessionEnergy } from './format';
import { Bar, Figure, Ico } from './parts';
import { ArrowRightIcon } from '@components/icons/lucide';

export default function Charging() {
  const navigation = useNavigation();
  const c = useDash(s => s.status?.charging) ?? {};
  const state = c.fault
    ? 'fault'
    : c.charging
    ? 'charging'
    : c.full
    ? 'full'
    : c.plugged
    ? 'plugged'
    : 'idle';
  const left = c.charging ? above(c.timeToFullMin) : 0;
  const soc = finite(c.socPercent) ? c.socPercent : null;
  const facts = [
    ['soc', soc === null ? null : percent(soc)],
    ['power', c.charging ? chargePower(c) : null],
    ['session', sessionEnergy(c)],
  ] as const;
  return (
    <>
      <div className={`db-state is-${state}`}>
        <i />
        {tr(`charge.state_${state}`)}
      </div>
      <div className="db-big">
        <strong>
          <Figure text={left ? duration(left) : '--'} />
        </strong>
        <span>{tr('charge.metric_ttf')}</span>
      </div>
      <Bar percent={soc ?? 0} />
      <div className="db-metrics">
        {facts.map(([id, text]) => (
          <div key={id} className="db-metric">
            <span>{tr(`charge.metric_${id}`)}</span>
            <strong>
              <Figure text={text ?? '--'} />
            </strong>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="db-more-link"
        onClick={() => navigation.navigate('charging' as never)}
      >
        {tr('charge.open')}
        <Ico d={ArrowRightIcon} size={16} />
      </button>
    </>
  );
}
