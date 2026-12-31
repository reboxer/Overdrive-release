// Browser: the edit card: the selected layer or the widget itself, its file, and what is wrong with it.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import Note from '@components/feedback/Note';
import { changeDoc, changeLayer, openEditTab, setSimple } from './actions';
import AdvancedEditor from './AdvancedEditor';
import { useBuilder, useLayer } from './builderStore';
import { ChecksPane, useChecks } from './ChecksPane';
import { SIZES, TYPES } from './engine/layerTypes';
import { MAX_ABOUT, MAX_NAME } from './engine/checks';
import { Section, Seg } from './fields';
import FilePane from './FilePane';
import { layerIcon } from './layerIcon';
import { sizeLabel, sizeOf, typeLabel } from './library';
import { signalLabel, signalOf, usedSignals } from './signals';
import SimpleEditor from './SimpleEditor';
import { Code, say } from './text';
import { WidgetIcon } from '@components/icons/lineIcons';
import { PenLineIcon } from '@components/icons/lucide';

function Head({
  icon,
  widget = false,
  name,
  label,
  placeholder,
  maxLength,
  kind,
  onRename,
}: {
  icon: LineArt;
  /** The widget itself, not a layer. */
  widget?: boolean;
  name: string;
  label: string;
  placeholder?: string;
  maxLength: number;
  kind: string;
  onRename: (name: string) => void;
}) {
  const t = usePageColors();
  return (
    <View style={styles.head}>
      <View
        style={[
          styles.icon,
          { backgroundColor: widget ? t.tertiarySoft : t.well },
        ]}
      >
        <LineIcon
          icon={icon}
          size={20}
          color={widget ? t.tertiary : t.onSurfaceVariant}
        />
      </View>
      <View style={styles.flex}>
        <TextInputField
          stretch
          label={label}
          placeholder={placeholder}
          maxLength={maxLength}
          value={name}
          onChangeText={onRename}
        />
      </View>
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
        {kind}
      </Text>
    </View>
  );
}

function Reads() {
  const widget = useBuilder(s => s.widget);
  const channels = widget.mqttChannels();
  const used = usedSignals(widget);
  if (!used.length && !channels.length) return <Note>{say('reads_none')}</Note>;
  return (
    <>
      {used.map(k => (
        <Note key={k} tone={!signalOf(k) ? 'warning' : 'plain'}>
          <Code>{k}</Code> {signalOf(k) ? signalLabel(k) : say('unknown_word')}
        </Note>
      ))}
      {channels.map(c => (
        <Note key={c}>
          <Code>{`mqtt('${c}')`}</Code> {say('mqtt_group')}
        </Note>
      ))}
    </>
  );
}

function WidgetSettings() {
  const { name = '', about = '', size } = useBuilder(s => s.doc);
  return (
    <>
      <Head
        widget
        icon={WidgetIcon}
        name={name}
        label={say('widget_name')}
        placeholder={say('untitled')}
        maxLength={MAX_NAME}
        kind={say('widget_word')}
        onRename={v => changeDoc({ name: v })}
      />
      <Section title={say('h_about')}>
        <TextInputField
          stretch
          lines={2}
          label={say('h_about')}
          placeholder={say('about_placeholder')}
          maxLength={MAX_ABOUT}
          value={about}
          onChangeText={v => changeDoc({ about: v || undefined })}
        />
      </Section>
      <Section title={say('h_size')}>
        <Seg
          options={Object.keys(SIZES).map(id => [id, sizeLabel(id)] as const)}
          value={sizeOf(size)}
          onChange={v => changeDoc({ size: v })}
        />
        <Note>{say('size_note')}</Note>
      </Section>
      <Section title={say('h_reads')}>
        <Reads />
      </Section>
    </>
  );
}

function Properties() {
  const t = usePageColors();
  const { simple, layerKey } = useBuilder(
    useShallow(s => ({
      simple: s.simple,
      layerKey: s.keys[s.selected],
    })),
  );
  const layer = useLayer();
  return (
    <>
      <View style={styles.modes}>
        <Seg
          options={[
            ['simple', say('mode_simple')],
            ['advanced', say('mode_advanced')],
          ]}
          value={simple ? 'simple' : 'advanced'}
          onChange={v => setSimple(v === 'simple')}
        />
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
          {say(simple ? 'mode_simple_hint' : 'mode_advanced_hint')}
        </Text>
      </View>
      {!layer ? (
        <WidgetSettings />
      ) : !TYPES[layer.type] ? (
        <Note>{say('layer_unknown', { type: String(layer.type) })}</Note>
      ) : (
        // Another layer starts its fields afresh.
        <React.Fragment key={layerKey}>
          <Head
            icon={layerIcon(layer.type)}
            name={layer.name || typeLabel(layer.type)}
            label={say('layer_name')}
            maxLength={MAX_NAME}
            kind={typeLabel(layer.type)}
            onRename={name => changeLayer({ name })}
          />
          {simple ? (
            <SimpleEditor layer={layer} />
          ) : (
            <AdvancedEditor layer={layer} />
          )}
        </React.Fragment>
      )}
    </>
  );
}

/** Where the open tab starts. */
export const PROPS = 'widget-props';

export default function EditCard() {
  const tab = useBuilder(s => s.editTab);
  const { checks, issues } = useChecks();
  return (
    <WCard icon={PenLineIcon} title={say('tab_edit')}>
      <Seg
        stretch
        options={[
          ['props', say('tab_props')],
          ['file', say('tab_file')],
          ['checks', `${say('tab_checks')} ${issues || '✓'}`],
        ]}
        value={tab}
        onChange={openEditTab}
      />
      <View nativeID={PROPS}>
        {tab === 'props' ? (
          <Properties />
        ) : tab === 'file' ? (
          <FilePane />
        ) : (
          <ChecksPane checks={checks} />
        )}
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  icon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  modes: { gap: 6, marginTop: 14 },
});
