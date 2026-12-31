// Shared: a settings card (.card with .card-header / .card-body; revamp tile look). With a title it folds.
import React, { useContext } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { SettingDesc } from '@components/rows/SettingRow';
import Foldable from '@components/motion/Foldable';
import { Turn } from '@components/motion/Expand';
import { useTile } from '@theme/surface';
import { usePageColors } from '@theme/colors';
import { PageLookContext } from './changed';
import { useFold, type Fold } from './fold';
import { ChevronDownIcon } from '@components/icons/lucide';

interface Props {
  /** Card title icon (24-grid markup). */
  icon?: LineArt;
  title?: string;
  /** Under the title, beside the icon, while the card is open. */
  desc?: string;
  /** Beside the title (a status badge). */
  titleBadge?: React.ReactNode;
  /** At the end of the header row. */
  headerEnd?: React.ReactNode;
  children?: React.ReactNode;
  /** Tinted as something the AI writes. */
  insight?: boolean;
  style?: StyleProp<ViewStyle>;
  /** One card over several rows of a list (LongPage): its start, a row, its end. */
  part?: 'top' | 'middle' | 'bottom';
  /** 'never', or 'closed' until it is opened once. A page that must know keeps the state itself (useFold). */
  fold?: 'never' | 'closed' | Fold;
}

interface FaceProps extends Omit<Props, 'fold'> {
  fold?: Fold;
}

function Face({
  icon,
  title,
  desc: line,
  titleBadge,
  headerEnd,
  children,
  insight,
  style,
  part,
  fold,
}: FaceProps) {
  const t = usePageColors();
  const tile = useTile(insight && 'insight');
  // Each row of a card over a list would show its own sheen and shadow.
  const face = part && part !== 'top' ? { backgroundColor: t.tile } : tile;
  const compact = useCompact();
  const pad = compact ? 16 : 20;
  const open = !fold || fold.open;
  const desc = open ? line : undefined;
  const headTop = compact || desc ? 14 : 16;
  const head = title !== undefined && (
    <>
      <View
        style={[
          styles.title,
          fold && !desc ? styles.titleFit : styles.titleFill,
          !!desc && styles.titleTop,
        ]}
      >
        {icon && (
          <View
            style={[
              styles.iconTile,
              !!desc && styles.iconNear,
              { backgroundColor: insight ? t.tertiarySoft : t.well },
            ]}
          >
            <LineIcon
              icon={icon}
              size={20}
              color={insight ? t.tertiary : t.onSurfaceVariant}
            />
          </View>
        )}
        <View style={desc ? styles.titleFill : styles.titleBox}>
          <Text
            style={[
              styles.titleText,
              { color: t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {title}
          </Text>
          {!!desc && <SettingDesc text={desc} />}
        </View>
        {titleBadge}
      </View>
      {headerEnd}
      {fold && (
        <View style={styles.arrow}>
          <Turn open={open}>
            <LineIcon icon={ChevronDownIcon} size={18} color={t.outline} />
          </Turn>
        </View>
      )}
    </>
  );
  const headStyle = [
    styles.header,
    {
      paddingTop: headTop,
      paddingHorizontal: pad,
      paddingBottom: open ? (compact ? 6 : 8) : headTop,
    },
  ];
  const body = children !== undefined && (
    <View
      style={{
        paddingHorizontal: pad,
        paddingBottom: part && part !== 'bottom' ? 0 : pad,
        paddingTop: part && part !== 'top' ? 0 : title !== undefined ? 4 : 8,
      }}
    >
      {children}
    </View>
  );
  return (
    <View style={[styles.card, face, part && open && styles[part], style]}>
      {head &&
        (fold ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={fold.toggle}
            style={({ pressed }) => [
              headStyle,
              pressed && { backgroundColor: t.press },
            ]}
          >
            {head}
          </Pressable>
        ) : (
          <View style={headStyle}>{head}</View>
        ))}
      {body && fold ? <Foldable open={open}>{body}</Foldable> : body}
    </View>
  );
}

function Folding({ closed, ...rest }: FaceProps & { closed: boolean }) {
  return <Face {...rest} fold={useFold(rest.title ?? '', closed)} />;
}

export default function WCard({ fold, ...rest }: Props) {
  const { onePage, revealed } = useContext(PageLookContext);
  if (typeof fold === 'object' && !revealed)
    return <Face {...rest} fold={fold} />;
  if (
    fold === 'never' ||
    revealed ||
    rest.title === undefined ||
    rest.children === undefined ||
    rest.part
  )
    return <Face {...rest} />;
  return <Folding {...rest} closed={onePage || fold === 'closed'} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden' },
  top: { borderBottomStartRadius: 0, borderBottomEndRadius: 0 },
  middle: { borderRadius: 0 },
  bottom: { borderTopStartRadius: 0, borderTopEndRadius: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleFill: { flex: 1 },
  // Whatever follows the title stays beside it; the arrow takes the end.
  titleFit: { flexShrink: 1, marginEnd: 12 },
  arrow: {
    width: 28,
    height: 28,
    marginStart: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    marginEnd: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconNear: { marginEnd: 4 },
  titleTop: { alignItems: 'flex-start' },
  titleBox: { flexShrink: 1 },
  titleText: { fontWeight: '600' },
});
