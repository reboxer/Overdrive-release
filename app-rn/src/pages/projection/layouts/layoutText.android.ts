// Car: what the car's layout states and refusals say (ProjectionLayoutTools.readableReason).
import type { LayoutStatus } from '@api/endpoints/projection';
import { tr } from '@i18n/useT';

export const say = (name: string, args: Record<string, string | number> = {}) =>
  tr(`projection.cluster_layouts_${name}`, args);

const REASONS: [text: string, reasons: string][] = [
  ['running', 'active'],
  ['reason_stopped', 'stopped sustained-release'],
  ['reason_preparing', 'preparing_layout'],
  ['reason_invalid_preset', 'invalid_preset'],
  ['unavailable', 'layouts_require_verified_di3_platform'],
  [
    'stop_projection_first',
    'stop_current_cluster_projection_before_starting_layout',
  ],
  [
    'wait',
    'layout_cleanup_or_activation_in_progress another_cluster_mode_is_starting previous_cluster_command_still_blocked',
  ],
  ['reason_cancelled', 'activation_cancelled acc_off_or_activation_cancelled'],
  [
    'reason_projection_closed',
    'projection_closed projection_or_acc_identity_lost linger relayout shutdown max-cap bs-disabled bs-gate-blocked retarget-headunit cast-app-uninstalled open-exception',
  ],
  ['reason_projection_not_open', 'cluster_projection_did_not_open'],
  ['reason_display_not_ready', 'cluster_display_not_ready'],
  [
    'reason_previous_pending',
    'previous_layout_cleanup_pending previous_layout_recovery_pending layout_mirror_detach_pending slot_rehome_not_confirmed slot_cleanup_unconfirmed',
  ],
  ['reason_presets_limit', 'presets_limit'],
  ['reason_save_failed', 'save_failed'],
  ['reason_preset_not_found', 'preset_not_found'],
  ['reason_app_not_started', 'slot_launch_failed'],
  [
    'reason_app_not_shown',
    'slot_foreground_not_verified slot_foreground_lost slot_window_clipped slot_resource_lost',
  ],
  [
    'reason_target_changed',
    'layout_cluster_target_not_verified layout_cluster_target_changed layout_cluster_target_unreadable',
  ],
  ['reason_car_off', 'acc_off_recovery_deferred acc-off'],
];

export function reasonText(status: Partial<LayoutStatus>): string {
  const reason = status.failure || status.reason || '';
  if (!reason) return '';
  if (reason.startsWith('di5_layouts_unavailable'))
    return say('di5_unavailable');
  // A pane's failure names the pane after a colon.
  const key = reason.split(':')[0];
  const known = REASONS.find(([, all]) => all.split(' ').includes(key));
  if (known) return say(known[0]);
  return reason.startsWith('open-')
    ? say('reason_projection_closed')
    : say('reason_unexpected', { reason });
}
