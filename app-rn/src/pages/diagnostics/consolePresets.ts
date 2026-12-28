// Car: the ADB console's ready-made commands (PresetCommands). The app turns /data/local/tmp into the folder in use.

/** Kills by process list, sparing the shell that runs it: pkill -f would match its own command line. */
const kill = (name: string, except = '') =>
  `ps -A -o PID,ARGS | grep -F ${name} | grep -v grep ${except}` +
  "| awk '{print $1}' | while read pid; do " +
  'if [ "$pid" != "$MY_PID" ]; then kill -9 $pid 2>/dev/null; fi; done';
const ME = 'MY_PID=$$; ';
const log = (name: string) => `cat /data/local/tmp/${name}.log | tail -50`;

/** Android string resource name of the label, and the command. */
export const PRESETS: [label: string, command: string][] = [
  [
    'diagnostics.adb_preset_process_status',
    "ps -ef | grep -E 'daemon|proxy|sing-box|cloudflared'",
  ],
  [
    'diagnostics.adb_preset_port_status',
    "netstat -tlnp | grep -E '8080|8119|8554'",
  ],
  ['diagnostics.adb_preset_proxy_logs', log('singbox')],
  ['diagnostics.adb_preset_tunnel_logs', log('cloudflared')],
  ['diagnostics.adb_preset_camera_logs', log('byd_cam_daemon')],
  ['diagnostics.adb_preset_sentry_logs', log('sentry_daemon')],
  ['diagnostics.adb_preset_kill_proxy', ME + kill('sing-box')],
  ['diagnostics.adb_preset_kill_tunnel', ME + kill('cloudflared')],
  [
    'diagnostics.adb_preset_kill_camera',
    // The watchdog first, or it starts the service again.
    ME +
      [
        kill('start_cam_daemon'),
        'rm -f /data/local/tmp/start_cam_daemon.sh',
        'sleep 1',
        kill('byd_cam_daemon'),
        'killall -9 byd_cam_daemon 2>/dev/null',
        'rm -f /data/local/tmp/camera_daemon.lock',
        'rm -rf /data/local/tmp/cam_watchdog.lock',
      ].join('; '),
  ],
  // Not acc_sentry_daemon, whose name holds this one's.
  [
    'diagnostics.adb_preset_kill_sentry',
    ME + kill('sentry_daemon', '| grep -v acc_sentry '),
  ],
  ['diagnostics.adb_preset_storage', 'df -h /data'],
  ['diagnostics.adb_preset_battery', 'dumpsys battery'],
  ['diagnostics.adb_preset_network', 'ip addr'],
  ['diagnostics.adb_preset_ping_test', 'ping -c 3 8.8.8.8'],
  ['diagnostics.adb_preset_proxy_settings', 'settings get global http_proxy'],
  ['diagnostics.adb_preset_reset_proxy', 'settings put global http_proxy :0'],
  ['diagnostics.adb_preset_acc_props', 'getprop | grep -i acc'],
];
