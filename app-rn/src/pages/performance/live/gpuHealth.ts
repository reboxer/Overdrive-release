// Shared: what the graphics load means. Phones and head units save power by racing up and back to idle, so a
// load that swings is healthy and one that stays high is not.
import { say } from '../perfText';

type GpuState = 'efficient' | 'optimal' | 'critical';

interface GpuHealth {
  state: GpuState;
  badge?: string;
  subtitle: string;
  hint?: string;
}

const WINDOW = 10;

/** The last readings, newest last. */
export const remember = (recent: number[], usage: number) =>
  [...recent, usage].slice(-WINDOW);

export function gpuHealth(
  recent: number[],
  usage: number,
  freqMhz: number,
): GpuHealth {
  const swings =
    recent.length >= 5 && Math.max(...recent) - Math.min(...recent) >= 20;
  const stuck =
    recent.length >= 8 &&
    recent.every(v => v >= 85) &&
    recent.reduce((a, b) => a + b, 0) / recent.length >= 88;
  const pct = usage.toFixed(0);
  const freq = freqMhz.toFixed(0);
  const look = (
    state: GpuState,
    badge: string | undefined,
    subtitle: string,
    hint?: string,
  ): GpuHealth => ({
    state,
    badge: badge && say(`gpu_${badge}`),
    subtitle: say(`gpu_sub_${subtitle}`),
    hint: hint && say(`gpu_hint_${hint}`, { pct, freq }),
  });
  const high = usage >= 70;
  const slow = freqMhz < 350;
  const fast = freqMhz >= 500;
  if (stuck) return look('critical', 'overloaded', 'locked_high', 'overloaded');
  if (swings && high)
    return look('efficient', 'healthy', 'dynamic_scaling', 'healthy');
  if (usage < 20 && slow) return look('optimal', 'idle', 'idle');
  if (high && slow)
    return look('efficient', 'efficient', 'efficient', 'efficient');
  if (usage >= 90 && fast)
    return look('critical', 'heavy', 'sustained', 'heavy');
  if (fast) return look('optimal', 'active', high ? 'burst' : 'active');
  return look('optimal', undefined, 'processing');
}
