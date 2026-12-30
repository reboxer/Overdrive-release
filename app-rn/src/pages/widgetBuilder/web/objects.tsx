// Browser: editing the car and the road: which parts show, and the readings they are connected to.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import Note from '@components/feedback/Note';
import { changeLayer } from './actions';
import { useBuilder, useWidget } from './builderStore';
import type { Layer } from './engine/types';
import { num, truthy, tyreText } from './engine/values';
import { CAR_PARTS, partsOf } from './engine/layerTypes';
import type { BuiltLayer } from './engine/layer';
import { Chip, Chips, Prop, Section } from './fields';
import { feedChoice, feedPatch, FEEDS, kindOf, type Feed } from './formula';
import { formulaProblem } from './problems';
import PropEditor from './PropEditor';
import {
  hazardName,
  isNumeric,
  sampleText,
  signalOptions,
  tyreUnit,
} from './signals';
import { decimalMark, NoteLink, rich, say, sayOr } from './text';

/** A battery on its own is drawn larger. */
const PACK_SCALE = 2.2;
const PRESETS = [
  { id: 'parts_whole', parts: CAR_PARTS, scale: 1 },
  {
    id: 'parts_nopack',
    parts: ['body', 'motors', 'tyres', 'pressures', 'flow'],
    scale: 1,
  },
  { id: 'parts_pack', parts: ['pack'], scale: PACK_SCALE },
];
const isPackOnly = (parts: string[]) => parts.join() === 'pack';

export function PartsEditor({ layer }: { layer: Layer }) {
  const current = CAR_PARTS.filter(p => partsOf(layer).has(p));
  const toggle = (part: string) => {
    const next = CAR_PARTS.filter(p => current.includes(p) !== (p === part));
    if (!next.length) return showToast(say('parts_keep_one'), 'warn');
    changeLayer({
      parts: next.join(','),
      ...(isPackOnly(next) !== isPackOnly(current) && {
        scale: isPackOnly(next) ? PACK_SCALE : 1,
      }),
    });
  };
  return (
    <Prop label={say('parts')} hint={say('parts_hint')}>
      <Chips>
        {CAR_PARTS.map(p => (
          <Chip
            key={p}
            label={say(`part.${p}`)}
            on={current.includes(p)}
            onPress={() => toggle(p)}
          />
        ))}
      </Chips>
      <View style={styles.presets}>
        {PRESETS.map(p => (
          <WButton
            key={p.id}
            secondary
            label={say(p.id)}
            onPress={() =>
              changeLayer({ parts: p.parts.join(','), scale: p.scale })
            }
          />
        ))}
      </View>
      <Note>{say('parts_note')}</Note>
    </Prop>
  );
}

/** What a feed brings now. */
function feedNow(f: Feed, { vals }: BuiltLayer): string {
  const n = num(vals[f.keys[0]]);
  switch (f.id) {
    case 'power':
      return n === null ? '–' : `${Math.round(n)} kW`;
    case 'soc':
      return n === null ? '–' : `${Math.round(n)} %`;
    case 'phase': {
      const phase = vals.phase;
      return phase == null ? '–' : sayOr(`phase_${phase}`, String(phase));
    }
    case 'tyres': {
      const unit = tyreUnit();
      const each = f.keys.map(k => {
        const bar = num(vals[k]);
        return bar === null ? '–' : tyreText(bar, unit, decimalMark());
      });
      return `${each.join(' · ')} ${unit}`;
    }
    default:
      return truthy(vals.ahead)
        ? say('feed_hazard_now', {
            what: hazardName(num(vals.hazard)),
            d: sampleText('hazard_m', num(vals.distance) ?? 0, 0),
          })
        : say('feed_hazard_none');
  }
}

function FeedNow({ feed }: { feed: Feed }) {
  const t = usePageColors();
  const widget = useWidget();
  const built = widget.layers[useBuilder(s => s.selected)];
  if (!built) return null;
  return (
    <Text
      style={[styles.now, { color: t.primary, fontSize: sizes.fs.caption }]}
    >
      {say('now_value', { v: feedNow(feed, built) })}
    </Text>
  );
}

function FeedRow({
  layer,
  feed,
  formulas,
}: {
  layer: Layer;
  feed: Feed;
  /** Offer to write its formula. */
  formulas: boolean;
}) {
  const [writing, setWriting] = useState(false);
  const built = useBuilder(s => s.widget.layers[s.selected]);
  const choice = feedChoice(layer, feed);
  const name = say(`feed_${feed.id}`);
  const choose = (c: string) => changeLayer(feedPatch(layer, feed, c));
  const problem =
    choice === 'custom'
      ? feed.keys.map(k => formulaProblem(built, k)).find(Boolean)
      : null;
  const others = say('feed_other');
  return (
    <Prop label={name} end={<FeedNow feed={feed} />}>
      <SelectField
        stretch
        label={name}
        value={choice}
        onChange={c => c !== 'custom' && choose(c)}
        options={[
          {
            value: 'auto',
            label: say('feed_auto', { what: say(`feed_${feed.id}_auto`) }),
          },
          ...(feed.fixed ?? []).map(v => ({
            value: `fixed:${v}`,
            label: say(`always_${v}`),
          })),
          { value: 'off', label: say('feed_off') },
          ...(choice === 'custom'
            ? [{ value: 'custom', label: say('feed_custom') }]
            : []),
          ...(feed.pick
            ? signalOptions(isNumeric).map(o => ({
                value: `sig:${o.value}`,
                label: o.label,
                group: others,
              }))
            : []),
        ]}
      />
      {choice === 'off' && <Note>{say('feed_off_note')}</Note>}
      {choice === 'custom' && (
        <Note tone={problem ? 'warning' : 'plain'}>
          {problem
            ? rich('feed_broken', { why: problem })
            : say('feed_custom_note')}{' '}
          <NoteLink label={say('feed_reset')} onPress={() => choose('auto')} />
        </Note>
      )}
      {formulas && (
        <Note>
          <NoteLink
            label={say(writing ? 'formula_hide' : 'formula_write')}
            onPress={() => setWriting(!writing)}
          />
        </Note>
      )}
      {formulas &&
        writing &&
        feed.keys.map(k => (
          <PropEditor
            key={k}
            layer={layer}
            name={k}
            kind={kindOf(layer.type, k)}
          />
        ))}
    </Prop>
  );
}

export function Feeds({
  layer,
  formulas,
}: {
  layer: Layer;
  formulas: boolean;
}) {
  return (
    <Section
      title={say(layer.type === 'road' ? 'connected_road' : 'connected_car')}
    >
      {(FEEDS[layer.type] ?? []).map(f => (
        <FeedRow key={f.id} layer={layer} feed={f} formulas={formulas} />
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  now: { fontWeight: '600' },
});
