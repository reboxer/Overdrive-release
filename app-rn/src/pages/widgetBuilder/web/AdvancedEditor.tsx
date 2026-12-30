// Browser: every property of a layer, each a fixed value or a formula.
import React from 'react';
import { changeLayer } from './actions';
import { useBuilder } from './builderStore';
import type { Layer } from './engine/types';
import { TYPES } from './engine/layerTypes';
import { Section, Seg } from './fields';
import { GeoEditor, isStyle, StyleEditor } from './layerFields';
import { Feeds, PartsEditor } from './objects';
import PropEditor from './PropEditor';
import { say } from './text';

const VALUE_KINDS = ['num', 'col', 'txt', 'bool'];

export default function AdvancedEditor({ layer }: { layer: Layer }) {
  const { w, h } = useBuilder(s => s.widget);
  const type = TYPES[layer.type];
  if (!type) return null;
  const props = Object.entries(type.props);
  const geo = props.filter(([, kind]) => kind === 'geo');
  const style = props.filter(([, kind]) => isStyle(kind));
  const showing = (
    <>
      <PropEditor layer={layer} name="visible" kind="bool" />
      <PropEditor layer={layer} name="opacity" kind="num" />
    </>
  );
  return (
    <>
      {type.object ? (
        <>
          <Section title={say('h_what_it_is')}>
            <Note>{say(`object_intro_${layer.type}`)}</Note>
            {layer.type === 'car' && <PartsEditor layer={layer} />}
          </Section>
          <Feeds layer={layer} formulas />
          <Section title={say('h_when_to_show')}>{showing}</Section>
        </>
      ) : (
        <Section title={say('h_what_it_shows')}>
          {layer.type === 'pulse' && <Note>{say('pulse_note_adv')}</Note>}
          {props
            .filter(([, kind]) => VALUE_KINDS.includes(kind))
            .map(([name, kind]) => (
              <PropEditor key={name} layer={layer} name={name} kind={kind} />
            ))}
          {showing}
        </Section>
      )}
      {geo.length > 0 && (
        <Section title={say('h_layout')}>
          {geo.map(([name]) => (
            <GeoEditor key={name} layer={layer} name={name} />
          ))}
          {layer.type === 'text' && <Note>{say('text_y_note', { w, h })}</Note>}
        </Section>
      )}
      {style.length > 0 && (
        <Section title={say('h_style')}>
          {style.map(([name, kind]) => (
            <StyleEditor key={name} layer={layer} name={name} kind={kind} />
          ))}
        </Section>
      )}
      {type.props.motion && (
        <Section title={say('h_motion')}>
          <Seg
            options={['none', 'number', 'liquid'].map(
              v => [v, say(`motion_${v}`)] as const,
            )}
            value={String(layer.motion ?? 'none')}
            onChange={motion => changeLayer({ motion })}
          />
          <Note>{say('motion_note')}</Note>
        </Section>
      )}
    </>
  );
}
import Note from '@components/feedback/Note';
