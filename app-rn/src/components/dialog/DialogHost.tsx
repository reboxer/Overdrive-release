// Shared: draws every open dialog (see dialog.ts) with React Native Paper's Modal, in the platform's look.
// Mounted once at the app root, inside the PaperProvider.
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Portal, Modal } from 'react-native-paper';
import {
  closeDialog,
  subscribeDialogs,
  type DialogAction,
  type DialogItem as Item,
  type DialogOptions,
  type OpenDialog,
} from './dialog';
import CrashGuard from '@components/layout/CrashGuard';
import Icon from '@components/icons/Icon';
import { useEscape } from './useEscape';
import { LEAVE, useDialogMotion } from './useDialogMotion';
import { DialogButton, DialogItem, useDialogLook } from './dialogLook';

interface DialogControl {
  /** Closes this dialog; showDialog resolves with id. */
  close: (id: string | null) => void;
  /** True while an action's onPress runs: the buttons are locked. */
  busy: boolean;
  /** Scrolls a part of the content to the top of the dialog. */
  reveal: (part: View | null) => void;
}

const LONG = 30;

// The scrim is ours: it fades with the dialog.
const NO_BACKDROP = { colors: { backdrop: 'transparent' } };

const Control = createContext<DialogControl>({
  close: () => undefined,
  busy: false,
  reveal: () => undefined,
});

/** For a dialog's content: close it with a result, or see whether an action is running. */
export function useDialogControl(): DialogControl {
  return useContext(Control);
}

function DialogFrame({
  d,
  onClose,
  busy: outerBusy = false,
  open = true,
}: {
  d: DialogOptions;
  /** False while it leaves. */
  open?: boolean;
  onClose: (id: string | null) => void;
  busy?: boolean;
}) {
  const look = useDialogLook();
  const win = useWindowDimensions();
  const [innerBusy, setBusy] = useState(false);
  const busy = innerBusy || outerBusy;
  const motion = useDialogMotion(
    d.side ? 'side' : d.sheet ? 'bottom' : 'middle',
    d.side ? Math.min(d.side, win.width) : win.height / 2,
    open,
  );
  const dismissable = d.dismissable !== false;
  const close = onClose;
  useEscape(() => {
    if (open && dismissable && !busy) close(null);
  });
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const contentTop = useRef(0);
  const reveal = (part: View | null) => {
    if (part && content.current)
      part.measureLayout(content.current, (_x, y) =>
        scroll.current?.scrollTo({ y: contentTop.current + y }),
      );
  };

  const press = async (a: DialogAction) => {
    if (busy || !open) return;
    if (!a.onPress) return close(a.id);
    setBusy(true);
    let keep = false;
    try {
      keep = (await a.onPress()) === false;
    } catch {
      keep = true;
    }
    setBusy(false);
    if (!keep) close(a.id);
  };

  const scrim = (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: d.full ?? look.scrim, opacity: motion.fade },
      ]}
    />
  );

  if (d.full)
    return (
      <>
        {scrim}
        <Modal
          visible={open}
          dismissable={false}
          dismissableBackButton={dismissable && !busy}
          onDismiss={() => close(null)}
          theme={NO_BACKDROP}
          style={styles.fullSpot}
          contentContainerStyle={[styles.full, { opacity: motion.fade }]}
        >
          <Control.Provider value={{ close, busy, reveal }}>
            {d.content}
          </Control.Provider>
        </Modal>
      </>
    );

  if (d.sheet || d.side || d.share || d.top) {
    // BottomSheetDialog opened expanded: up to 640 wide, from the bottom edge, as tall as its content.
    const side = d.side && {
      width: Math.min(d.side, win.width),
      height: win.height,
      borderTopEndRadius: 0,
    };
    const share = d.share && {
      // Less a dialog window's 24dp insets.
      width: win.width * d.share - 48,
      maxHeight: win.height * 0.95,
    };
    const top = d.top && {
      width: Math.min(d.top, win.width - 48),
      maxHeight: win.height * 0.72,
      marginTop: win.height * 0.09,
    };
    return (
      <>
        {scrim}
        <Modal
          visible={open}
          dismissable={dismissable && !busy && !d.backOnly}
          dismissableBackButton={dismissable && !busy}
          onDismiss={() => close(null)}
          theme={NO_BACKDROP}
          style={
            top
              ? styles.topSpot
              : share
              ? styles.center
              : side
              ? styles.sideSpot
              : styles.sheetSpot
          }
          contentContainerStyle={[
            share || top ? look.frame : look.sheet,
            styles.frame,
            top ||
              share ||
              side || {
                width: Math.min(640, win.width),
                maxHeight: win.height,
              },
            motion.style,
          ]}
        >
          <Control.Provider value={{ close, busy, reveal }}>
            {d.content}
          </Control.Provider>
        </Modal>
      </>
    );
  }

  const actions = d.actions ?? [];
  const row = (item: Item) => (
    <DialogItem
      key={item.id}
      label={item.label}
      swatch={item.swatch}
      selected={
        d.selectedItem === undefined ? undefined : item.id === d.selectedItem
      }
      disabled={busy}
      onPress={() => close(item.id)}
    />
  );
  // The apps of the car: only the rows in view are drawn.
  const long = (d.items?.length ?? 0) > LONG && !d.content && !d.message;
  const hasBody = !!(d.message || d.content || d.items?.length);
  return (
    <>
      {scrim}
      <Modal
        visible={open}
        dismissable={dismissable && !busy && !d.backOnly}
        dismissableBackButton={dismissable && !busy}
        onDismiss={() => close(null)}
        theme={NO_BACKDROP}
        style={styles.center}
        contentContainerStyle={[
          look.frame,
          styles.frame,
          { width: look.width(win, !!d.wide), maxHeight: win.height * 0.9 },
          motion.style,
        ]}
      >
        <Control.Provider value={{ close, busy, reveal }}>
          {!!d.icon && !d.iconStart && (
            <View style={[styles.icon, { marginTop: look.padding }]}>
              <Icon name={d.icon} size={24} color={look.iconColor} />
            </View>
          )}
          {!!d.title && !!d.icon && d.iconStart && (
            <View
              style={[
                styles.iconTitle,
                {
                  marginTop: look.padding,
                  marginHorizontal: look.padding,
                  marginBottom: hasBody ? 5 : 0,
                },
              ]}
            >
              <Icon name={d.icon} size={32} color={look.accent} />
              <Text
                accessibilityRole="header"
                style={[look.title, styles.flex]}
              >
                {d.title}
              </Text>
            </View>
          )}
          {!!d.title && !(d.icon && d.iconStart) && (
            <Text
              accessibilityRole="header"
              style={[
                look.title,
                !!d.icon && styles.centred,
                {
                  marginTop: d.icon ? 16 : look.padding,
                  marginHorizontal: look.padding,
                  marginBottom: hasBody ? look.titleGap : 0,
                },
              ]}
            >
              {d.title}
            </Text>
          )}
          {long && (
            <View style={[styles.body, { height: win.height }]}>
              <FlashList
                data={d.items}
                extraData={busy}
                initialScrollIndex={Math.max(
                  0,
                  d.items?.findIndex(i => i.id === d.selectedItem) ?? 0,
                )}
                keyExtractor={item => item.id}
                renderItem={({ item }) => row(item)}
              />
            </View>
          )}
          {hasBody && !long && (
            <ScrollView
              ref={scroll}
              style={styles.body}
              contentContainerStyle={{
                paddingTop: d.title || d.bleed ? 0 : look.padding,
              }}
              keyboardShouldPersistTaps="handled"
            >
              {!!d.message && (
                <Text
                  style={[
                    look.message,
                    {
                      marginHorizontal: look.padding,
                      // A bleed layout starts below the message's own padding.
                      marginBottom: d.bleed && d.content != null ? 27 : 0,
                    },
                  ]}
                >
                  {d.message}
                </Text>
              )}
              {d.content != null && (
                <View
                  ref={content}
                  onLayout={e => {
                    contentTop.current = e.nativeEvent.layout.y;
                  }}
                  style={{ paddingHorizontal: d.bleed ? 0 : look.padding }}
                >
                  <CrashGuard>{d.content}</CrashGuard>
                </View>
              )}
              {d.items?.map(row)}
            </ScrollView>
          )}
          {actions.length > 0 ? (
            <View
              style={[
                styles.actions,
                {
                  marginTop: look.actionsGap,
                  paddingBottom: look.actionsBottom,
                  paddingEnd: look.actionsEnd - 4,
                  paddingStart: look.padding - 4,
                },
              ]}
            >
              {actions.map(a => (
                <View key={a.id} style={a.start && styles.startAction}>
                  <DialogButton
                    label={a.label}
                    primary={a.primary}
                    danger={a.danger}
                    errorLabel={a.errorLabel}
                    disabled={busy || a.disabled}
                    onPress={() => press(a)}
                  />
                </View>
              ))}
            </View>
          ) : (
            !d.bleed && <View style={{ height: look.padding }} />
          )}
        </Control.Provider>
      </Modal>
    </>
  );
}

/**
 * The same dialog for a screen that keeps its own state: shown while visible, its buttons' onPress run without
 * closing it, and back or a tap outside call onDismiss. busy locks it.
 */
export function DialogView({
  visible,
  onDismiss,
  busy,
  ...d
}: DialogOptions & {
  visible: boolean;
  onDismiss: () => void;
  busy?: boolean;
}) {
  // While it leaves it shows what it last held: the screen has let go of it by then.
  const last = useRef(d);
  if (visible) last.current = d;
  const mounted = useLeaving(visible);
  if (!mounted) return null;
  const held = last.current;
  return (
    <Portal>
      <DialogFrame
        open={visible}
        d={{
          ...held,
          actions: held.actions?.map(a => ({
            ...a,
            onPress: async () => {
              await a.onPress?.();
              return false;
            },
          })),
        }}
        busy={busy}
        onClose={() => onDismiss()}
      />
    </Portal>
  );
}

/** True until a closed dialog has left the screen. */
function useLeaving(open: boolean): boolean {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open) return;
    const gone = setTimeout(() => setMounted(false), LEAVE + 60);
    return () => clearTimeout(gone);
  }, [open]);
  return mounted;
}

function Hosted({ d, open }: { d: OpenDialog; open: boolean }) {
  if (!useLeaving(open)) return null;
  return (
    <Portal>
      <DialogFrame d={d} open={open} onClose={id => closeDialog(d.key, id)} />
    </Portal>
  );
}

export default function DialogHost() {
  const [stack, setStack] = useState<OpenDialog[]>([]);
  // The dialogs of the last change that are no longer open: they are leaving.
  const [left, setLeft] = useState<OpenDialog[]>([]);
  const before = useRef(stack);
  useEffect(
    () =>
      subscribeDialogs(next => {
        const keys = new Set(next.map(d => d.key));
        const gone = before.current.filter(d => !keys.has(d.key));
        before.current = next;
        setStack(next);
        if (gone.length) setLeft(gone);
      }),
    [],
  );
  return (
    <>
      {[...left, ...stack].map(d => (
        <Hosted key={d.key} d={d} open={stack.includes(d)} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  topSpot: { alignItems: 'center', justifyContent: 'flex-start' },
  sheetSpot: { alignItems: 'center', justifyContent: 'flex-end' },
  // Under the system bars too.
  fullSpot: { marginTop: 0, marginBottom: 0 },
  full: { flex: 1, elevation: 0, backgroundColor: 'transparent' },
  sideSpot: { alignItems: 'flex-end' },
  icon: { alignItems: 'center' },
  iconTitle: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  flex: { flex: 1 },
  startAction: { marginEnd: 'auto' },
  centred: { textAlign: 'center' },
  frame: { elevation: 0, overflow: 'hidden', justifyContent: 'flex-start' },
  body: { flexGrow: 0, flexShrink: 1 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    rowGap: 8,
  },
});
