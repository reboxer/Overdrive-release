// Shared: the performance page's line icons (performance.html), on a 24 grid.
import {
  ActivityIcon,
  ChartColumnIcon,
  ClockIcon,
  CpuIcon,
  GpuIcon,
  LayersIcon,
  MemoryStickIcon,
  RotateCwIcon,
  TrashIcon,
} from '@components/icons/lucide';

const CELL =
  '<rect x="6" y="7" width="12" height="10" rx="1"/><path d="M6 10H4a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h2"/><path d="M18 10h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-2"/>';

export const ICON = {
  cell: CELL,
  evBattery: `${CELL}<path d="M10 10v4M14 10v4"/>`,
  soh: `${CELL}<path d="M9 12.5L11 10.5 12 12 13 10.5 15 12.5"/>`,
  pulse: ActivityIcon,
  cells:
    '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 6v12M15 6v12"/>',
  cpu: CpuIcon,
  ram: MemoryStickIcon,
  gpu: GpuIcon,
  layers: LayersIcon,
  refresh: RotateCwIcon,
  bars: ChartColumnIcon,
  trash: TrashIcon,
  clock: ClockIcon,
};
