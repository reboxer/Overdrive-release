// Shared: driver-assistance features the car turns off at every start (surveillance.js toggleAssistOff). Which ones it
// can depends on the car: all of them, two, or a few that work only in Park.
import type { AssistControl } from '@api/endpoints/surveillance';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import {
  bump,
  enqueue,
  get,
  latest,
  setConfig,
  setSaved,
  write,
  type AssistOff,
  type Config,
} from './survCore';

const ASSIST_CONTROLS: AssistControl[] = [
  'cpd',
  'lda',
  'elka',
  'dms',
  'slw',
  'chime',
  'whileDriving',
];

const t = (key: string) => tr(`surveillance.assist_off_${key}`);

const parkedAssist = (c: Config, control: AssistControl) =>
  !c.assistOffAvailable &&
  (c.assistOffParked?.[control] === true ||
    (control === 'slw' && c.assistOffSlwOnly === true));

const scopeOf = (c: Config) =>
  c.assistOffAvailable
    ? 'sealion7'
    : c.assistOffDmsAvailable
    ? 'd50f'
    : 'parked';

const inD50f = (control: AssistControl) =>
  control === 'dms' || control === 'slw';

/** The rows to show, with what each one does on this car. */
export function assistRows(c: Config) {
  const all = c.assistOffAvailable === true;
  const d50f = !all && c.assistOffDmsAvailable === true;
  const parked = ASSIST_CONTROLS.filter(x => parkedAssist(c, x));
  const works = (x: AssistControl) =>
    all || parked.includes(x) || (d50f && inD50f(x));
  const some = all || d50f || parked.length > 0;
  const confirm = c.assistOffConfirmModel === true;
  return {
    title:
      !d50f && parked.length === 1
        ? null
        : t(
            parked.length
              ? 'section_parked'
              : d50f
              ? 'section_d50f'
              : 'section',
          ),
    // Nothing works yet: they show what there would be.
    rows: ASSIST_CONTROLS.filter(x => !some || works(x)).map(control => ({
      control,
      works: works(control),
      name: t(control === 'whileDriving' ? 'while_driving' : control),
      desc: t(
        control === 'whileDriving'
          ? 'while_driving_desc'
          : parked.includes(control)
          ? `${control}_parked_desc`
          : control === 'dms'
          ? d50f
            ? 'dms_desc_d50f'
            : 'dms_readback_desc'
          : `${control}_desc`,
      ),
    })),
    dmsMode: all,
    note:
      confirm || !some
        ? tr(
            `surveillance.startup_assist_${
              confirm ? 'confirm_model' : 'unavailable'
            }`,
          )
        : null,
  };
}

function askText(c: Config, control: AssistControl) {
  if (control === 'whileDriving')
    return `${t('while_driving')}. ${t('while_driving_confirm_body')}`;
  const name = `${t(control)}. `;
  if (parkedAssist(c, control)) return name + t(`${control}_parked_desc`);
  const more =
    control === 'cpd'
      ? t('cpd_desc')
      : scopeOf(c) === 'sealion7' && ['dms', 'slw', 'chime'].includes(control)
      ? t('reapply_note')
      : '';
  return `${name}${t('confirm_body')} ${more}`.trim();
}

/** The newest write of a field wins; one for another car profile is dropped. */
async function save<K extends keyof AssistOff>(key: K, value: AssistOff[K]) {
  const scope = scopeOf(get().config);
  const slot = `assistOff.${scope}.${key}`;
  const version = bump(slot);
  const before = get().config.assistOff[key];
  const show = (v: AssistOff[K]) =>
    setConfig({ assistOff: { ...get().config.assistOff, [key]: v } });
  const current = () => scope === scopeOf(get().config);
  show(value);
  try {
    await enqueue(() =>
      write('/api/surveillance/config', {
        assistOff: { [key]: value },
        assistOffScope: scope,
      }),
    );
    if (!current()) return;
    const { saved } = get();
    if (saved) setSaved({ assistOff: { ...saved.assistOff, [key]: value } });
    if (!latest(slot, version)) return;
    show(value);
    showToast(t(value ? 'saved_on' : 'saved_off'), 'success');
  } catch {
    if (!current() || !latest(slot, version)) return;
    show(get().saved?.assistOff[key] ?? before);
    showToast(tr('surveillance.startup_assist_save_failed'), 'error');
  }
}

export async function toggleAssistOff(control: AssistControl, on: boolean) {
  const c = get().config;
  if (on) {
    const drive = control === 'whileDriving';
    const ok = await confirmDialog({
      title: t(drive ? 'while_driving_confirm_title' : 'confirm_title'),
      body: askText(c, control),
      confirmLabel: t('confirm_ok'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    // The question was about the car as it was then.
    if (!ok || scopeOf(c) !== scopeOf(get().config)) return;
  }
  save(control, on);
}

/** All three driver-monitoring switches, or the distraction alerts alone. */
export function setDmsMode(mode: AssistOff['dmsMode']) {
  if (scopeOf(get().config) === 'sealion7') save('dmsMode', mode);
}
