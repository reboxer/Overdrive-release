// Shared: what Muse can read and what it can do, and what it never can.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { MuseScope, MuseStatus, MuseTool } from '@api/endpoints/muse';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import AutoGrid from '@components/cards/AutoGrid';
import WCard from '@components/cards/WCard';
import LoadFailed from '@components/feedback/LoadFailed';
import Note from '@components/feedback/Note';
import { WrenchIcon } from '@components/icons/lucide';
import { say, toolDesc, toolTitle } from '@features/muse/museText';
import { useMuseTools } from '@features/muse/useMuse';

function Tools({
  scope,
  tools,
  off,
}: {
  scope: MuseScope;
  tools: MuseTool[];
  off: boolean;
}) {
  const t = usePageColors();
  const list = tools.filter(
    x => (x.scope === 'control') === (scope === 'control'),
  );
  return (
    <View>
      <Text
        accessibilityRole="header"
        style={[
          styles.group,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {say(`tools_${scope}`)}
      </Text>
      {off && <Note text={say('tools_control_hint')} />}
      <View style={off && styles.off}>
        {list.map((tool, i) => (
          <View
            key={tool.name}
            style={[
              styles.tool,
              i > 0 && [styles.line, { borderTopColor: t.hairline }],
            ]}
          >
            <Text
              style={[
                styles.name,
                { color: t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {toolTitle(tool.name, tools)}
            </Text>
            {!!toolDesc(tool.name) && <Note text={toolDesc(tool.name)} />}
          </View>
        ))}
      </View>
    </View>
  );
}

export default function ToolsCard({ status }: { status: MuseStatus | null }) {
  const { data: tools, failed, again } = useMuseTools();
  const limits = status?.limits;
  return (
    <WCard icon={WrenchIcon} title={say('tools_title')}>
      {status && !status.enabled && <Note text={say('tools_off_hint')} />}
      {!tools &&
        (failed ? (
          <LoadFailed text={say('tools_load_failed')} onRetry={again} />
        ) : (
          <Note text={tr('common.loading')} />
        ))}
      {tools && (
        <AutoGrid min={360} gap={24}>
          <Tools scope="read" tools={tools} off={false} />
          <Tools
            scope="control"
            tools={tools}
            off={!!status && !(status.enabled && status.allowControl)}
          />
        </AutoGrid>
      )}
      {limits && (
        <Note
          style={styles.after}
          text={say('limits', {
            read: limits.readPerMin || 60,
            control: limits.controlPerMin || 12,
            camera: limits.cameraPerMin || 6,
          })}
        />
      )}
      <Note style={styles.after} text={say('never_list')} />
    </WCard>
  );
}

const styles = StyleSheet.create({
  group: { marginTop: 8, marginBottom: 2, fontWeight: '700' },
  tool: { paddingVertical: 10 },
  line: { borderTopWidth: 1 },
  name: { fontWeight: '600' },
  off: { opacity: 0.5 },
  after: { marginTop: 10 },
});
