// Copies the classic translations into src/i18n/locales/<language>/<file>.json: the web catalogs whole, and the
// Android strings listed in locale-keys.json. Run `npm run locales` after merging main. While the classic
// interface exists its files are the source; once it is gone, this script goes too and the JSON files are edited.
import fs from 'node:fs';
import path from 'node:path';

const ASSETS = path.join(
  import.meta.dirname,
  '../../app/src/main/assets/web/i18n',
);
// The second one names the parts the public build only has a stand-in for.
const RES = ['main', 'oss'].map(set =>
  path.join(import.meta.dirname, `../../app/src/${set}/res`),
);
const OUT = path.join(import.meta.dirname, '../src/i18n/locales');

/** Each language with its Android folders, the closest first. English fills what is missing at run time. */
const LANGUAGES: Record<string, string[]> = {
  en: ['values'],
  'zh-CN': ['values-zh-rCN'],
  'zh-TW': ['values-zh-rTW'],
  'pt-BR': ['values-pt-rBR', 'values-pt'],
  es: ['values-es'],
  de: ['values-de'],
  fr: ['values-fr'],
  it: ['values-it'],
  nb: ['values-nb'],
  nl: ['values-nl'],
  ja: ['values-ja'],
  ko: ['values-ko'],
  th: ['values-th'],
  vi: ['values-vi'],
  hi: ['values-hi'],
  tr: ['values-tr'],
  ru: ['values-ru'],
  ar: ['values-ar'],
  cs: ['values-cs'],
  he: ['values-he', 'values-iw'],
};

/** Files that hold more than one section, or one under another name. Any other section has its own file. */
const FILES: Record<string, string[]> = {
  about: ['about', 'backup', 'update', 'logs'],
  app: ['app', 'theme', 'ui_mode'],
  assistant: ['genai', 'voice_assistant', 'trip_briefing'],
  automations: ['automation', 'community'],
  charging: ['charge'],
  common: ['common', 'status', 'errors', 'confirm', 'toast', 'offline'],
  'key-mapping': ['keymap'],
  live: ['liveview', 'stream', 'pip', 'map'],
  'module-faults': ['moduleFaults'],
  navigation: ['nav', 'rail', 'dashboardBuilder'],
  notifications: ['notif', 'notiflog'],
  onboarding: ['onboarding', 'launcher', 'setup_guide'],
  performance: ['performance', 'soh'],
  proximity: ['remote_access'],
  recording: ['recording', 'oem_dashcam'],
  recordings: ['recordings', 'events', 'tlview', 'factory_dvr', 'player'],
  'remote-dev-view': ['remote_dev'],
  'road-sense': ['road_sense'],
  'safe-keep': ['safekeep'],
  'seat-positions': ['seatpos'],
  'service-mode': ['service_mode'],
  sessions: ['sessions', 'shortcuts'],
  'sign-in': ['login', 'pin_lock', 'stepup'],
  surveillance: ['surveillance', 'roi', 'safe_loc'],
  trips: ['trip'],
  vehicle: ['vehicle', 'vehicle_control'],
  'widget-builder': ['widgetBuilder'],
  'byd-cloud': ['byd_cloud'],
};
const UNUSED = ['_meta', 'auth'];
/** The Dashboard Builder isn't ported: only its name in the menu. */
const ONLY: Record<string, string[]> = { dashboardBuilder: ['nav'] };
const FILE_OF = Object.fromEntries(
  Object.entries(FILES).flatMap(([file, list]) => list.map(s => [s, file])),
);

const ENTITIES: Record<string, string> = {
  lt: '<',
  gt: '>',
  amp: '&',
  quot: '"',
  apos: "'",
};
const ESCAPES: Record<string, string> = { n: '\n', t: '\t' };

/** A text, one per plural form, or a group of them. */
type Texts = { [key: string]: string | Texts };
/** Where a text of the app comes from (locale-keys.json). */
type Keys = Record<string, { from: string; args?: string[] }>;

/** A text as Android reads it: markup dropped, spaces joined outside quotes, escapes resolved. */
function androidText(raw: string): string {
  const plain = raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;'),
    )
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e: string) => {
      if (e[0] !== '#') return ENTITIES[e] ?? all;
      const hex = /^#x/i.test(e);
      return String.fromCodePoint(
        parseInt(e.slice(hex ? 2 : 1), hex ? 16 : 10),
      );
    });
  let out = '';
  let quoted = false;
  for (let i = 0; i < plain.length; i++) {
    const c = plain[i]!;
    if (c === '\\') {
      const next = plain[++i] ?? '';
      if (next === 'u') {
        out += String.fromCharCode(parseInt(plain.slice(i + 1, i + 5), 16));
        i += 4;
      } else out += ESCAPES[next] ?? next;
    } else if (c === '"') quoted = !quoted;
    else if (!quoted && /[ \t\r\n]/.test(c)) {
      while (/[ \t\r\n]/.test(plain[i + 1] ?? '')) i++;
      if (out && i + 1 < plain.length) out += ' ';
    } else out += c;
  }
  return out;
}

/** The texts of one Android folder: a string, or an object with one text per plural form. */
function androidStrings(folder: string) {
  const texts: Record<string, string | Record<string, string>> = {};
  const files = RES.map(res => path.join(res, folder))
    .filter(dir => fs.existsSync(dir))
    .flatMap(dir => fs.readdirSync(dir).map(f => path.join(dir, f)))
    .filter(f => f.endsWith('.xml'));
  for (const file of files) {
    const xml = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    for (const [, kind, name = '', body = ''] of xml.matchAll(
      /<(string|plurals)\s[^>]*?\bname="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g,
    ))
      texts[name] =
        kind === 'string'
          ? androidText(body)
          : Object.fromEntries(
              [
                ...body.matchAll(
                  /<item\s+quantity="(\w+)"[^>]*>([\s\S]*?)<\/item>/g,
                ),
              ].map(([, form, text]) => [form, androidText(text!)]),
            );
  }
  return texts;
}

/** "%1$d of %2$s" with the names ["n", "total"] becomes "{n} of {total}". */
function named(text: string, names: string[], key: string): string {
  let next = 0;
  return text.replace(/%(?:(\d+)\$)?[-,.0-9]*([a-zA-Z%])/g, (all, at, type) => {
    if (type === '%') return '%';
    const name = names[at ? Number(at) - 1 : next++];
    if (!name) throw new Error(`${key}: no name for ${all} in "${text}"`);
    return `{${name}}`;
  });
}

const FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];
const isPlural = (v: string | Texts): v is Record<string, string> =>
  typeof v === 'object' &&
  typeof v.other === 'string' &&
  Object.keys(v).every(k => FORMS.includes(k));

/** i18next keeps each plural form under its own key: clips_one, clips_other. */
function put(section: Texts, key: string, value: string | Texts) {
  if (isPlural(value))
    for (const [form, text] of Object.entries(value))
      section[`${key}_${form}`] = text;
  else if (typeof value === 'object') {
    const inner: Texts = {};
    section[key] = inner;
    for (const [k, v] of Object.entries(value)) put(inner, k, v);
  } else section[key] = value;
}

function sectionsOf(lang: string, keys: Keys) {
  const sections: Record<string, Texts> = {};
  const web: Record<string, Texts> = JSON.parse(
    fs.readFileSync(path.join(ASSETS, `${lang}.json`), 'utf8'),
  );
  for (const [name, texts] of Object.entries(web))
    if (!UNUSED.includes(name))
      put(
        sections,
        name,
        ONLY[name]
          ? Object.fromEntries(
              ONLY[name].filter(k => texts[k]).map(k => [k, texts[k]!]),
            )
          : texts,
      );
  const android: ReturnType<typeof androidStrings> = Object.assign(
    {},
    ...[...LANGUAGES[lang]!].reverse().map(androidStrings),
  );
  for (const [key, { from, args = [] }] of Object.entries(keys)) {
    const value = android[from];
    if (value === undefined) {
      if (lang === 'en') throw new Error(`No Android text named ${from}`);
      continue;
    }
    const [section, name] = key.split('.') as [string, string];
    put(
      (sections[section] ??= {}),
      name,
      typeof value === 'string'
        ? named(value, args, key)
        : Object.fromEntries(
            Object.entries(value).map(([f, t]) => [f, named(t, args, key)]),
          ),
    );
  }
  return sections;
}

const identifier = (file: string) =>
  file.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

function write(lang: string, keys: Keys): number {
  const files: Record<string, Record<string, Texts>> = {};
  for (const [name, texts] of Object.entries(sectionsOf(lang, keys)))
    (files[FILE_OF[name] ?? name] ??= {})[name] = texts;
  const dir = path.join(OUT, lang);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const names = Object.keys(files).sort();
  for (const name of names)
    fs.writeFileSync(
      path.join(dir, `${name}.json`),
      `${JSON.stringify(files[name], null, 2)}\n`,
    );
  fs.writeFileSync(
    path.join(dir, 'index.ts'),
    `// Generated by tools/convert-locales.mts.\n${names
      .map(n => `import ${identifier(n)} from './${n}.json';\n`)
      .join('')}\nexport default {\n${names
      .map(n => `  ...${identifier(n)},\n`)
      .join('')}};\n`,
  );
  return names.length;
}

const texts: Keys = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, 'locale-keys.json'), 'utf8'),
);
for (const lang of Object.keys(LANGUAGES))
  console.log(lang, write(lang, texts), 'files');
