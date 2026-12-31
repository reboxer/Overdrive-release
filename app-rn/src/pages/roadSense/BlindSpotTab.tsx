// Shared: RoadSense → Blind Spot: the camera view shown while indicating.
import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { speedText, useCarUnits } from '@hooks/useCarUnits';
import ChoiceCards from '@components/forms/ChoiceCards';
import SettingRow from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { ChoiceRow, SelectRow, SwitchRow } from '@components/rows/controlRows';
import {
  BLEND_RANGE,
  FRAMING_NEUTRAL,
  FRAMING_RANGE,
  REAR_SIZES,
  framingField,
  framingKey,
  isPreset,
  tidy,
  type Angle,
  type Blend,
  type Cameras,
  type Corner,
  type Framing,
  type FramingKey,
  type Side,
} from './config';
import { Buttons, layoutOptions, percent, SavedSliderRow } from './parts';
import {
  applyBlend,
  applyDisplay,
  applySpeed,
  change,
  commitLive,
  editBlend,
  editDisplay,
  editSpeed,
  pickSide,
  readSpeed,
  resetBlend,
  savedSpeed,
  say,
  setBlindSpot,
  setPreview,
  setRearView,
  showLive,
  useRoadSense,
} from './roadSenseStore';
import {
  ViewBothIcon,
  ViewRearIcon,
  ViewSideIcon,
} from '@components/icons/lineIcons';
import {
  ClockIcon,
  EyeIcon,
  PanelsTopLeftIcon,
  VideoIcon,
} from '@components/icons/lucide';

const VIEWS = {
  both: ViewBothIcon,
  side: ViewSideIcon,
  rear: ViewRearIcon,
};

const IN_CAR = Platform.OS !== 'web';
const CAMERAS: Cameras[] = ['both', 'side', 'rear'];
const BLEND: [keyof Blend, string][] = [
  ['rearFov', 'bs_rear_fov'],
  ['sideFov', 'bs_side_fov'],
  ['yaw', 'bs_yaw'],
  ['roll', 'bs_roll'],
  ['pitch', 'bs_pitch'],
  ['feather', 'bs_feather'],
  ['projExp', 'bs_proj_exp'],
  ['rearRoll', 'bs_rear_roll'],
  ['rearPitch', 'bs_rear_pitch'],
];
const FRAMING: [FramingKey, string][] = [
  ['angle', 'bs_framing_angle'],
  ['zoom', 'bs_framing_zoom'],
  ['panX', 'bs_framing_pan_x'],
  ['panY', 'bs_framing_pan_y'],
];
const CORNERS: Corner[] = ['tl', 'tr', 'bl', 'br', 'center'];
const PRESET: Record<Side, Angle> = { left: 310, right: 40 };
const sides = () => [
  { value: 'left' as const, label: say('bs_turn_left') },
  { value: 'right' as const, label: say('bs_turn_right') },
];

function framingText(key: FramingKey, v: number) {
  if (key === 'zoom') return `${v.toFixed(2)}×`;
  const n = Math.round(key === 'angle' ? v : v * 100);
  return `${n > 0 ? '+' : ''}${n}${key === 'angle' ? '°' : '%'}`;
}

function MainCard() {
  const c = useRoadSense(s => s.config);
  return (
    <WCard
      icon={EyeIcon}
      title={say('bs_title')}
      headerEnd={
        <StatusBadge
          state={c.bsEnabled ? 'active' : 'inactive'}
          text={tr(c.bsEnabled ? 'status.on' : 'status.off')}
        />
      }
    >
      <SwitchRow
        last={!IN_CAR}
        name={say('bs_enable')}
        desc={say('bs_enable_desc_short')}
        value={c.bsEnabled}
        onChange={setBlindSpot}
      />
      {IN_CAR && (
        <ChoiceRow
          last
          name={say('bs_preview_title')}
          desc={say('bs_preview_live_desc')}
          options={[
            { value: 'off' as const, label: say('bs_preview_off') },
            ...sides(),
          ]}
          value={c.bsPreview ? c.bsPreviewSide : 'off'}
          onChange={setPreview}
        />
      )}
    </WCard>
  );
}

function BlendRows() {
  const { saved, edit, busy } = useRoadSense(
    useShallow(s => ({
      saved: s.config.blend,
      edit: s.blend,
      busy: s.applying === 'blend',
    })),
  );
  const blend = edit ?? saved;
  return (
    <>
      <SettingRow name={say('bs_stitch_title')} desc={say('bs_stitch_desc')} />
      {BLEND.map(([key, text]) => (
        <SavedSliderRow
          key={key}
          text={say(text)}
          value={blend[key]}
          range={BLEND_RANGE[key]}
          format={v => String(tidy(v))}
          onDrag={v => editBlend(key, tidy(v))}
        />
      ))}
      <Buttons>
        <WButton
          secondary
          label={say('bs_reset')}
          disabled={busy}
          onPress={resetBlend}
        />
        <WButton
          label={say('bs_save')}
          disabled={!edit || busy}
          onPress={() => applyBlend()}
        />
      </Buttons>
    </>
  );
}

function FramingRows({ side, angle }: { side: Side; angle: Angle }) {
  const field = framingField(angle);
  const all = useRoadSense(s => s.config[field]);
  const now = all[side];
  const save = (part: Partial<Framing>) =>
    commitLive(
      { [field]: { ...all, [side]: { ...now, ...part } } },
      Object.fromEntries(
        Object.entries(part).map(([k, v]) => [
          framingKey(angle, k as keyof Framing, side),
          v,
        ]),
      ),
    );
  return (
    <>
      <SettingRow
        name={say(`bs_framing_${side}_title`)}
        desc={say('bs_framing_desc_live')}
        control={
          <WButton
            secondary
            label={say('bs_framing_reset')}
            onPress={() => save(FRAMING_NEUTRAL)}
          />
        }
      />
      <SwitchRow
        name={say('bs_framing_mirror')}
        desc={say(
          isPreset(angle)
            ? 'bs_framing_mirror_desc'
            : 'bs_framing_mirror_flip_desc',
        )}
        value={now.mirror}
        onChange={mirror => save({ mirror })}
      />
      {FRAMING.map(([key, text]) => (
        <SavedSliderRow
          key={`${side}${field}${key}`}
          text={say(text)}
          value={now[key]}
          range={FRAMING_RANGE[key]}
          format={v => framingText(key, v)}
          onDrag={v => showLive(framingKey(angle, key, side), tidy(v))}
          onSave={v => save({ [key]: tidy(v) })}
        />
      ))}
    </>
  );
}

function CameraCard() {
  const { c, side } = useRoadSense(
    useShallow(s => ({
      c: s.config,
      side: s.side,
    })),
  );
  const t = usePageColors();
  const { cameras } = c;
  const angle = c.rotation[side];
  const angles: Angle[] = [0, 90, 180, 270, 'auto'];
  // The slanted preset only fits the side camera.
  if (cameras === 'side')
    angles.splice(side === 'left' ? 4 : 1, 0, PRESET[side]);
  const shown = !isPreset(angle)
    ? angle
    : cameras === 'rear'
    ? 0
    : PRESET[side];
  return (
    <WCard icon={VideoIcon} title={say('bs_view_title')}>
      <SettingRow
        stack
        name={say('bs_merge_title')}
        control={
          <ChoiceCards
            across={3}
            options={CAMERAS.map(value => ({
              value,
              label: say(`bs_merge_${value}`),
              desc: say(`bs_merge_${value}_desc`),
              icon: (
                <LineIcon
                  icon={VIEWS[value]}
                  size={sizes.button.height > 48 ? 32 : 26}
                  color={t.onSurfaceVariant}
                />
              ),
            }))}
            value={cameras}
            onChange={v =>
              v !== cameras &&
              change('blindspot', { cameras: v }, { mergeMode: v })
            }
          />
        }
      />
      {cameras === 'both' ? (
        <BlendRows />
      ) : (
        <>
          <ChoiceRow
            name={say('bs_side_title')}
            desc={say('bs_side_desc')}
            options={sides()}
            value={side}
            onChange={pickSide}
          />
          <ChoiceRow
            stack
            name={say(`bs_rotation_${side}_title`)}
            desc={[say(`bs_rotation_${side}_desc`)]}
            options={angles.map(value => ({
              value,
              label: say(`bs_rotation_${value}`),
            }))}
            value={shown}
            onChange={a =>
              a !== angle &&
              change(
                'blindspot',
                { rotation: { ...c.rotation, [side]: a } },
                { [side === 'left' ? 'rotationLeft' : 'rotationRight']: a },
              )
            }
          />
          {angle === 'auto' && (
            <ChoiceRow
              stack
              name={say(`bs_auto_base_${side}_title`)}
              desc={say('bs_auto_base_desc')}
              options={[0, 90, 180, 270].map(value => ({
                value,
                label: say(`bs_rotation_${value}`),
              }))}
              value={c.rotationBase[side]}
              onChange={a =>
                a !== c.rotationBase[side] &&
                change(
                  'blindspot',
                  { rotationBase: { ...c.rotationBase, [side]: a } },
                  {
                    [side === 'left'
                      ? 'rotationBaseLeft'
                      : 'rotationBaseRight']: a,
                  },
                )
              }
            />
          )}
          {cameras === 'side' && <FramingRows side={side} angle={angle} />}
          {!(cameras === 'side' && isPreset(angle)) && (
            <SavedSliderRow
              last
              text={say('bs_rectify_title')}
              desc={say('bs_rectify_desc_short')}
              value={c.fisheye}
              range={[0, 100, 1]}
              format={String}
              onDrag={v => showLive('rectifyStrength', v)}
              onSave={fisheye =>
                commitLive({ fisheye }, { rectifyStrength: fisheye })
              }
            />
          )}
        </>
      )}
    </WCard>
  );
}

function PlaceCard() {
  const { saved, edit, busy } = useRoadSense(
    useShallow(s => ({
      saved: s.config.display,
      edit: s.display,
      busy: s.applying === 'display',
    })),
  );
  const d = edit ?? saved;
  const place = d.places[d.target];
  const move = (patch: Partial<typeof place>) =>
    editDisplay({
      places: { ...d.places, [d.target]: { ...place, ...patch } },
    });
  const corner = (side: Side) => (
    <ChoiceRow
      stack
      last={side === 'right'}
      name={say(`bs_position_${side}`)}
      options={CORNERS.map(value => ({
        value,
        label: say(`bs_corner_${value}`),
      }))}
      value={place.corner[side]}
      onChange={v => {
        move({ corner: { ...place.corner, [side]: v } });
        pickSide(side);
      }}
    />
  );
  return (
    <WCard icon={PanelsTopLeftIcon} title={say('bs_layout_title')}>
      <ChoiceRow
        name={say('bs_display')}
        desc={say('bs_display_desc')}
        options={[
          {
            value: 'head_unit' as const,
            label: say('bs_display_headunit'),
          },
          { value: 'cluster' as const, label: say('bs_display_cluster') },
        ]}
        value={d.target}
        onChange={target => editDisplay({ target })}
      />
      {d.target === 'cluster' && (
        <SelectRow
          name={say('bs_cluster_layout')}
          desc={say('bs_cluster_layout_desc')}
          options={layoutOptions()}
          value={d.clusterLayout}
          onChange={clusterLayout => editDisplay({ clusterLayout })}
        />
      )}
      <SavedSliderRow
        text={say('bs_size')}
        value={place.size}
        range={[15, 90, 1]}
        format={percent}
        onDrag={size => move({ size })}
      />
      {corner('left')}
      {corner('right')}
      <Buttons>
        <WButton
          label={tr('common.apply_changes')}
          disabled={!edit || busy}
          onPress={applyDisplay}
        />
      </Buttons>
    </WCard>
  );
}

function WhenCard() {
  const { c, edit, busy } = useRoadSense(
    useShallow(s => ({
      c: s.config,
      edit: s.speed,
      busy: s.applying === 'speed',
    })),
  );
  const units = useCarUnits();
  const t = usePageColors();
  const text = edit ?? savedSpeed(c);
  const { min, max, error } = readSpeed(text);
  const a = speedText(min, units);
  const b = speedText(max, units);
  const hint = error
    ? error
    : min && max
    ? say('bs_speed_between', { a, b })
    : min
    ? say('bs_speed_above', { a })
    : max
    ? say('bs_speed_below', { b })
    : say('bs_speed_any');
  const muted = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const box = (end: 'min' | 'max') => (
    <TextInputField
      width={76}
      keyboardType="numeric"
      maxLength={3}
      label={say(`bs_speed_${end}_aria`)}
      value={text[end]}
      invalid={!!error}
      onChangeText={v => editSpeed({ [end]: v })}
    />
  );
  return (
    <WCard icon={ClockIcon} title={say('bs_when_title')}>
      <SettingRow
        last
        name={say('bs_speed_range_title')}
        desc={say('bs_speed_range_desc')}
        control={
          <View style={styles.range}>
            {box('min')}
            <Text style={muted}>–</Text>
            {box('max')}
            <Text style={muted}>km/h</Text>
          </View>
        }
      >
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.hint, muted, !!error && { color: t.bad }]}
        >
          {hint}
        </Text>
      </SettingRow>
      <Buttons>
        <WButton
          label={tr('common.apply_changes')}
          disabled={
            !!error || busy || (min === c.minSpeed && max === c.maxSpeed)
          }
          onPress={applySpeed}
        />
      </Buttons>
      <SwitchRow
        last
        name={say('bs_reverse_title')}
        desc={say('bs_reverse_desc')}
        value={c.hideInReverse}
        onChange={hideInReverse =>
          change(
            'blindspot',
            { hideInReverse },
            { suppressInReverse: hideInReverse },
          )
        }
      />
    </WCard>
  );
}

/** Only on head units that can have it. */
function RearViewCard() {
  const { supported, enabled, size, corner } = useRoadSense(
    s => s.config.rearView,
  );
  if (!supported) return null;
  const nearest = REAR_SIZES.reduce((a, b) =>
    Math.abs(b - size) < Math.abs(a - size) ? b : a,
  );
  const names = ['small', 'medium', 'large'];
  return (
    <WCard icon={VideoIcon} title={say('rear_view_title')}>
      <SwitchRow
        last={!enabled}
        name={say('rear_view_enable')}
        desc={say('rear_view_desc')}
        value={enabled}
        onChange={on => setRearView({ enabled: on })}
      />
      {enabled && (
        <>
          <ChoiceRow
            name={say('rear_view_size')}
            options={REAR_SIZES.map((value, i) => ({
              value,
              label: say(`rear_view_${names[i]}`),
            }))}
            value={nearest}
            onChange={to => setRearView({ size: to })}
          />
          <ChoiceRow
            last
            name={say('rear_view_position')}
            desc={say('rear_view_position_desc')}
            options={(['tl', 'tr'] as const).map(value => ({
              value,
              label: say(`bs_corner_${value}`),
            }))}
            value={corner}
            onChange={to => setRearView({ corner: to })}
          />
        </>
      )}
    </WCard>
  );
}

export default function BlindSpotTab() {
  return (
    <>
      <MainCard />
      <CameraCard />
      <PlaceCard />
      <WhenCard />
      <RearViewCard />
    </>
  );
}

const styles = StyleSheet.create({
  range: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hint: { marginTop: 6 },
});
