// Browser: where a layer is and how it is styled.
import React from 'react';
import TextInputField from '@components/forms/TextInputField';
import { changeLayer } from './actions';
import { useBuilder } from './builderStore';
import type { Layer } from './engine/types';
import { TYPES } from './engine/layerTypes';
import { NumberSlider, Prop, Seg } from './fields';
import { PLACE, propLabel } from './propNames';
import { say, sayOr } from './text';

export function GeoEditor({ layer, name }: { layer: Layer; name: string }) {
  const { w, h } = useBuilder(s => s.widget);
  const range = PLACE[name];
  if (!range) return null;
  const [min, most, step] = range;
  const v = layer[name];
  const rest = TYPES[layer.type]?.defaults[name];
  return (
    <Prop label={propLabel(name)}>
      <NumberSlider
        label={propLabel(name)}
        range={[min, most === 'W' ? w : most === 'H' ? h : most, step]}
        value={typeof v === 'number' ? v : undefined}
        rest={typeof rest === 'number' ? rest : undefined}
        onChange={n => n !== null && changeLayer({ [name]: n })}
      />
    </Prop>
  );
}

const STYLES: Record<string, [string | number, string][]> = {
  weight: [
    [500, 'w500'],
    [600, 'w600'],
    [700, 'w700'],
  ],
  align: [
    ['left', 'left'],
    ['center', 'center'],
    ['right', 'right'],
  ],
  shape: [
    ['rect', 'rect'],
    ['circle', 'circle'],
    ['path', 'path'],
  ],
};
/** What a new path starts as. */
const FIRST_PATH = 'M0 20 L20 0 L40 20 Z';

export const isStyle = (kind: string) =>
  kind in STYLES || kind === 'path' || kind.startsWith('enum:');

export function StyleEditor({
  layer,
  name,
  kind,
}: {
  layer: Layer;
  name: string;
  kind: string;
}) {
  const label = name === 'side' ? say('drives_on') : propLabel(name);
  if (kind === 'path')
    return (
      <Prop label={label} hint={say('style.path_hint')}>
        <TextInputField
          stretch
          lines={2}
          label={label}
          maxLength={2000}
          value={String(layer.d ?? '')}
          onChangeText={d => changeLayer({ d })}
        />
      </Prop>
    );
  const options = STYLES[kind]
    ? STYLES[kind].map(([v, word]) => [v, say(`style.${word}`)] as const)
    : kind
        .slice('enum:'.length)
        .split(',')
        .map(v => [v, sayOr(`enum.${v}`, v)] as const);
  return (
    <Prop label={label}>
      <Seg<string | number>
        options={options}
        value={(layer[name] as string | number | undefined) ?? options[0][0]}
        onChange={v =>
          changeLayer({
            [name]: v,
            ...(v === 'path' && !layer.d && { d: FIRST_PATH }),
          })
        }
      />
    </Prop>
  );
}
