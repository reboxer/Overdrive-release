// Shared: the countries a BYD account can be registered in, with the server and language each one uses.
import i18next from '@i18n';
import { tr } from '@i18n/useT';

interface Country {
  code: string;
  language: string;
  region: string;
}

/** By server region; a country is its code, with its language where that isn't English. */
const BY_REGION: Record<string, string> = {
  eu: 'AL AT:de BE BA BG HR CY CZ DK EE FI FR:fr DE:de GR HU IS IE IL:he IT:it XK LV LI:de LT LU:fr MT MD:ru MC:fr ME NL:nl MK NO PL PT:pt RO RS SK SI ES:es SE CH:de UA:ru GB VA:it',
  mx: 'AR:es BO:es CL:es CO:es CR:es DO:es EC:es SV:es GT:es HN:es MX:es NI:es PA:es PY:es PE:es UY:es',
  au: 'AU NZ',
  no: 'BH:ar EG:ar JO:ar KW:ar MU MA:ar QA:ar RE:fr ZA AE:ar',
  sg: 'BD BT BN KH PF:fr HK:zh_TW LA MO:zh_TW MY MV MN MM NP NC:fr PK PH SG LK TH:th',
  br: 'BR:pt',
  cn: 'CN:zh',
  in: 'IN',
  id: 'ID:id',
  jp: 'JP:ja',
  kz: 'KZ:ru',
  om: 'OM:ar',
  sa: 'SA:ar',
  kr: 'KR:ko',
  tr: 'TR:tr',
  uz: 'UZ:ru',
  vn: 'VN:vi',
};

const COUNTRIES: Country[] = Object.entries(BY_REGION).flatMap(
  ([region, list]) =>
    list.split(' ').map(entry => {
      const [code, language = 'en'] = entry.split(':');
      return { code, language, region };
    }),
);

/** The country to show for an account that only has its region stored. */
const MAIN: Record<string, string> = {
  eu: 'GB',
  no: 'AE',
  mx: 'MX',
  sg: 'SG',
  au: 'AU',
};

export function countryOf(code?: string, region = 'eu'): Country {
  const find = (c?: string) => COUNTRIES.find(x => x.code === c);
  const server = region === 'kr-ali' ? 'kr' : region;
  return (
    find(code?.trim().toUpperCase()) ??
    find(MAIN[server]) ??
    COUNTRIES.find(c => c.region === server) ??
    find('GB')!
  );
}

/** Named in the app's language and sorted by that name. */
export const countryOptions = () =>
  COUNTRIES.map(({ code }) => ({
    value: code,
    label: `${tr(`byd_cloud.countries.${code}`)} (${code})`,
  })).sort((a, b) => a.label.localeCompare(b.label, i18next.language));

export const regionName = (region: string) =>
  tr(`surveillance.byd_region_${region === 'no' ? 'mena' : region}`);
