// Shared: the place prices' texts, which the new interface words more simply.
import { useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';

const SIMPLER: Record<string, string> = {
  'charge.tariff_saved': 'price_saved',
  'charge.tariff_deleted': 'price_deleted',
  'charge.tariff_err_save': 'err_save',
  'charge.tariff_err_delete': 'err_delete',
  'charge.tariff_limit': 'err_limit',
  'charge.tariff_err_no_rate': 'err_no_price',
  'charge.tariff_err_rate_range': 'err_range',
  'charge.tariff_err_radius': 'err_radius',
  'charge.tariff_err_label': 'err_name',
  'charge.tariff_err_dupe_label': 'err_dupe',
  'charge.tariff_auto_hint': 'saved_place',
  'charge.tariff_reprice_pending': 'reprice_later',
  'charge.tariff_reprice_failed': 'reprice_failed',
  'charge.tariff_reprice_unconfirmed': 'reprice_unconfirmed',
  'charge.tariff_confirm_delete': 'delete_price_body',
  'charge.tariff_unnamed': 'unnamed_place',
  'charge.tariff_no_rate': 'no_price_set',
  'charge.tariff_no_gps': 'no_position',
  'charge.tariff_ac_short': 'per_kwh',
  'charge.tariff_dc_short': 'fast_charger',
  'charge.tariff_pill_here': 'here',
  'charge.tariff_fallback_global': 'elsewhere_price',
  'charge.tariff_fallback_default': 'elsewhere_place',
  // What the page itself says.
  'charge.settings_title': 'settings',
  'charge.settings_auto_record': 'record',
  'charge.settings_auto_record_desc': 'record_desc',
  'charge.settings_rate': 'price',
  'charge.settings_rate_desc': 'price_desc',
  'charge.settings_dc_rate': 'fast_price',
  'charge.settings_dc_rate_desc': 'fast_price_desc',
  'charge.tariffs_title': 'places',
  'charge.tariffs_desc': 'places_desc',
  'charge.tariffs_empty': 'places_empty',
  'charge.tariff_add_here': 'add_place',
  'charge.tariff_label': 'name',
  'charge.tariff_ac_rate': 'price',
  'charge.tariff_dc_rate': 'fast_price',
  'charge.tariff_dc_rate_hint': 'same_price',
  'charge.tariff_radius': 'radius',
  'charge.tariff_radius_hint': 'radius_hint',
  'charge.tariff_location': 'where',
};

export function word(key: string, vars: Record<string, unknown> = {}): string {
  const simpler = useUiMode.getState().newInterface && SIMPLER[key];
  return tr(simpler ? `charge.simple.${simpler}` : key, vars);
}
