// Converts the OverDrive app's vector drawables into src/generated/icons.ts for react-native-svg.
// Usage: node tools/convert-icons.mts <path to app/src, e.g. ../app/src>
import fs from 'node:fs';
import path from 'node:path';
const src = process.argv[2]!;

interface Shape {
  d: string | null;
  fill?: 1;
  stroke?: 1;
  sw?: number;
  cap?: string;
  join?: string;
  evenOdd?: 1;
  fa?: number;
}
interface Group {
  g: string;
  nodes: Node[];
}
type Node = Shape | Group;

const names = [
  'dashboard',
  'smart_toy',
  'live',
  'recording',
  'parking',
  'vehicle_control',
  'overlay_mode_proximity',
  'seat_positions',
  'projection',
  'custom_layouts',
  'charging',
  'maintenance',
  'trips',
  'roadsense',
  'roadsense_map',
  'widgets',
  'automations',
  'key_mapping',
  'integrations',
  'muse',
  'notifications',
  'hotspot',
  'diagnostics',
  'settings',
  'update',
  'help',
  'chevron_right',
  'brand_od',
  // About
  'sidebar_logo',
  'directions_car',
  'backup_export',
  'backup_import',
  'check',
  'console',
  'star',
  'share',
  'youtube',
  'favorite',
  'arrow_down',
  'download_log',
  // Settings
  'recording_settings',
  'sentry',
  'recording_storage',
  'overlay_rec_active',
  'security_lock',
  'services',
  'delete',
  'language',
  'pin_backspace',
  // Dashboard
  'expand',
  'arrow_outward',
  'battery_health',
  'copy',
  'warning',
  'clear',
  // Background services
  'camera_select',
  'vpn_lock',
  'cloud',
  'link',
  'mqtt',
  'telegram',
  'signal_disconnected',
  // Security, Overlay
  'security_change',
  'security_timer',
  'security_recovery',
  'overlay_replay_active',
  'overlay_trip_active',
  'check_circle',
  'overlay_mic_active',
  'volume_on',
  // Integrations
  'route',
  // Launcher invitation
  'ac_unit',
  'music_note',
  // Projection
  'stop',
  'crop_free',
  'volume_down',
  'keyboard',
  'star_filled',
  'saved_home',
  // Diagnostics
  'traffic_monitor',
  'camera_probe',
  'swap_horiz',
  // Recordings
  'filter_list',
  'events',
  'location_pin',
  'sd_card',
  'nav_search',
  'chevron_left',
  'more_vert',
  'person',
  'pedal_bike',
  'pets',
  'error',
  'play_circle',
  'recording_file',
  'fullscreen',
  'fullscreen_exit',
  'volume_off',
  'back',
  'rec_ic_play',
  'rec_ic_pause',
  'tl_ic_timeline',
  'tl_ic_skip_prev',
  'tl_ic_skip_next',
  'tl_ic_playing',
  'hazard_pothole',
  'hazard_breaker',
  'hazard_rough',
  'hazard_unknown',
  ...['all', 'front', 'right', 'rear', 'left'].flatMap(q => [
    'quadrant_' + q,
    'dashcam_' + q,
  ]),
];
const attr = (s: string, n: string): string | null => {
  const m = s.match(new RegExp('android:' + n + '="([^"]*)"'));
  return m ? m[1]! : null;
};
function parse(xml: string) {
  const root = xml.match(/<vector([\s\S]*?)>/)![1]!;
  const out = {
    vw: Number(attr(root, 'viewportWidth')),
    vh: Number(attr(root, 'viewportHeight')),
    nodes: [] as Node[],
  };
  const stack = [out.nodes];
  const re = /<(\/?)(group|path|clip-path)\b([\s\S]*?)(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const [, close, tag, body = '', self] = m;
    if (close) {
      if (tag === 'group') stack.pop();
      continue;
    }
    const cur = stack[stack.length - 1]!;
    if (tag === 'group') {
      const t: string[] = [];
      const px = +(attr(body, 'pivotX') || 0),
        py = +(attr(body, 'pivotY') || 0);
      const tx = +(attr(body, 'translateX') || 0),
        ty = +(attr(body, 'translateY') || 0);
      const sx = attr(body, 'scaleX'),
        sy = attr(body, 'scaleY'),
        r = attr(body, 'rotation');
      if (tx || ty) t.push(`translate(${tx} ${ty})`);
      if (px || py) t.push(`translate(${px} ${py})`);
      if (r) t.push(`rotate(${r})`);
      if (sx || sy) t.push(`scale(${sx || 1} ${sy || 1})`);
      if (px || py) t.push(`translate(${-px} ${-py})`);
      const g: Group = { g: t.join(' '), nodes: [] };
      cur.push(g);
      if (!self) stack.push(g.nodes);
    } else if (tag === 'path') {
      const p: Shape = { d: attr(body, 'pathData') };
      // A transparent fill (#00xxxxxx) is none: the outline icons set one beside their stroke.
      const fc = attr(body, 'fillColor');
      if (
        fc &&
        !/^#00[0-9a-f]{6}$/i.test(fc) &&
        fc !== '@android:color/transparent'
      )
        p.fill = 1;
      if (attr(body, 'strokeColor')) {
        p.stroke = 1;
        p.sw = +(attr(body, 'strokeWidth') || 1);
      }
      if (attr(body, 'strokeLineCap')) p.cap = attr(body, 'strokeLineCap')!;
      if (attr(body, 'strokeLineJoin')) p.join = attr(body, 'strokeLineJoin')!;
      if (attr(body, 'fillType') === 'evenOdd') p.evenOdd = 1;
      // #66FFFFFF: the colour is the tint's, its alpha is the drawable's.
      if (fc && p.fill && /^#[0-9a-f]{8}$/i.test(fc)) {
        const alpha = parseInt(fc.slice(1, 3), 16) / 255;
        if (alpha < 1) p.fa = +alpha.toFixed(2);
      }
      if (attr(body, 'fillAlpha')) p.fa = Number(attr(body, 'fillAlpha'));
      if (!fc && !p.stroke) p.fill = 1;
      cur.push(p);
    }
  }
  return out;
}
const icons: Record<string, ReturnType<typeof parse>> = {};
for (const n of names) {
  const f = ['main', 'oss']
    .map(d =>
      path.join(
        src,
        d,
        'res/drawable/' + (/^(rec|tl)_ic_/.test(n) ? n : 'ic_' + n) + '.xml',
      ),
    )
    .find(fs.existsSync);
  if (!f) {
    console.error('missing', n);
    continue;
  }
  icons[n] = parse(fs.readFileSync(f, 'utf8'));
}
fs.writeFileSync(
  path.join(import.meta.dirname, '../src/generated/icons.ts'),
  "// Generated by tools/convert-icons.mts from the app's vector drawables. Do not edit.\n" +
    "import type { IconData } from '@components/icons/iconTypes';\n\n" +
    'const icons = ' +
    JSON.stringify(icons) +
    ' satisfies Record<string, IconData>;\n\n' +
    'export type IconName = keyof typeof icons;\nexport default icons;\n',
);
console.log('icons:', Object.keys(icons).length);
