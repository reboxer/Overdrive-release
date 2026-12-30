// One video element playing a stretch of the timeline: through hls.js, or by Safari itself where that can't run.
import type HlsType from 'hls.js';
import type { BaseTrack, Fragment, LoadPolicy } from 'hls.js';
import { mediaUrl } from '@platform/media';
import { canPlay, mediaSource, tracksOf, type Tracks } from './codecs';
import {
  buildTable,
  itemAt,
  readPlaylist,
  timeAt,
  type Piece,
  type Table,
} from './table';

type Player = 'hls' | 'safari';

export interface StreamError {
  /** codec, broken: this clip won't play here, or at all. playlist: the stream didn't open. */
  kind: 'codec' | 'broken' | 'playlist' | 'network' | 'media';
  /** The car's answer; 0: none. */
  status: number;
  /** Of the piece it is about. */
  url?: string;
  /** hls.js only has to be started again. */
  restart?: boolean;
}

interface StreamEvents {
  onTable: () => void;
  onError: (e: StreamError) => void;
  /** A piece is about to be read; its clip's header was; it is there. */
  onReading?: (url: string) => void;
  onHeader?: (url: string, tracks: Tracks, playable: boolean) => void;
  onRead?: () => void;
}

/** What hls.js tells about a clip's header; its own types leave it out. */
interface Header {
  frag: Fragment;
  tracks: Partial<Record<'audio' | 'video' | 'audiovideo', BaseTrack>>;
}

let hlsLoading: Promise<typeof HlsType> | null = null;
/** Only the timeline needs it: loaded when it first plays. */
function loadHls() {
  hlsLoading ??= import('hls.js/light').then(m => m.default as typeof HlsType);
  hlsLoading.catch(() => (hlsLoading = null));
  return hlsLoading;
}

let kind: Promise<Player | null> | null = null;
function playerKind(): Promise<Player | null> {
  const safari = document
    .createElement('video')
    .canPlayType('application/vnd.apple.mpegurl')
    ? 'safari'
    : null;
  if (!mediaSource()) return Promise.resolve(safari);
  kind ??= loadHls().then(Hls => (Hls.isSupported() ? 'hls' : safari));
  kind.catch(() => (kind = null));
  return kind;
}

const policy = (first: number, all: number, retries: number): LoadPolicy => ({
  default: {
    maxTimeToFirstByteMs: first,
    maxLoadTimeMs: all,
    timeoutRetry: { maxNumRetry: 1, retryDelayMs: 0, maxRetryDelayMs: 0 },
    errorRetry: {
      maxNumRetry: retries,
      retryDelayMs: 1000,
      maxRetryDelayMs: 4000,
    },
  },
});

const REBUILD_EVERY = 250;

export class Stream {
  /** Null until the stream is open. */
  table: Table | null = null;
  safari = false;
  private hls: HlsType | null = null;
  private reading = false;
  /** Asked for before the video could go there. */
  private wanted: number | null = null;
  private run = 0;
  private stale = false;
  private builtAt = 0;

  constructor(
    readonly video: HTMLVideoElement,
    /** Seconds read ahead. */
    private ahead: number,
    private on: StreamEvents,
  ) {
    video.addEventListener('loadedmetadata', this.land);
    video.addEventListener('error', this.broke);
  }

  async open(path: string) {
    this.close();
    const { run } = this;
    try {
      const [player, url] = await Promise.all([playerKind(), mediaUrl(path)]);
      if (run !== this.run) return;
      this.safari = player === 'safari';
      if (player === 'hls') await this.openHls(url, run);
      else if (player) await this.openSafari(url, run);
      else this.on.onError({ kind: 'codec', status: 0 });
    } catch {
      if (run === this.run) this.on.onError({ kind: 'playlist', status: 0 });
    }
  }

  private async openHls(url: string, run: number) {
    const Hls = await loadHls();
    if (run !== this.run) return;
    const { Events } = Hls;
    const hls = new Hls({
      maxBufferLength: this.ahead,
      maxMaxBufferLength: 2 * this.ahead,
      backBufferLength: this.ahead,
      lowLatencyMode: false,
      // Reading starts where it is to play.
      autoStartLoad: false,
      manifestLoadPolicy: policy(20000, 30000, 1),
      playlistLoadPolicy: policy(20000, 30000, 1),
      fragLoadPolicy: policy(10000, 30000, 2),
    });
    this.hls = hls;
    hls.on(Events.LEVEL_LOADED, () =>
      // Once hls.js itself is done with it.
      queueMicrotask(() => {
        if (run === this.run && !this.table) this.build();
      }),
    );
    hls.on(Events.LEVEL_PTS_UPDATED, () => (this.stale = true));
    hls.on(Events.FRAG_LOADING, (_, { frag }) => this.on.onReading?.(frag.url));
    hls.on(Events.FRAG_PARSING_INIT_SEGMENT, (_, data) => {
      const { frag, tracks } = data as Header;
      const video = tracks.audiovideo ?? tracks.video;
      this.on.onHeader?.(
        frag.url,
        tracks.audiovideo ? 'both' : tracksOf(!!video, !!tracks.audio),
        !video?.codec || canPlay(video.codec, video.container),
      );
    });
    hls.on(Events.FRAG_BUFFERED, () => this.on.onRead?.());
    hls.on(Events.ERROR, (_, e) => {
      const D = Hls.ErrorDetails;
      const status = e.response?.code ?? e.networkDetails?.status ?? 0;
      const tell = (what: StreamError['kind'], more?: Partial<StreamError>) =>
        this.on.onError({ kind: what, status, url: e.frag?.url, ...more });
      if (
        e.details === D.BUFFER_ADD_CODEC_ERROR ||
        e.details === D.BUFFER_INCOMPATIBLE_CODECS_ERROR ||
        e.details === D.MANIFEST_INCOMPATIBLE_CODECS_ERROR
      )
        return tell('codec');
      // No clip in it.
      if (e.details === D.LEVEL_EMPTY_ERROR)
        return tell('playlist', { status: 404 });
      // hls.js would ask again; the car would say the same.
      const refused = e.details === D.FRAG_LOAD_ERROR && status >= 400;
      if (!e.fatal && !(refused && status < 500)) return;
      if (!this.table) return tell('playlist');
      if (e.details === D.FRAG_PARSING_ERROR && e.frag) return tell('broken');
      if (e.type === Hls.ErrorTypes.NETWORK_ERROR) return tell('network');
      tell('media', { restart: e.details === D.MEDIA_SOURCE_REQUIRES_RESET });
    });
    hls.attachMedia(this.video);
    hls.loadSource(new URL(url, window.location.href).href);
  }

  /** Takes over the times hls.js corrects as it reads. */
  refresh() {
    if (this.stale && performance.now() - this.builtAt > REBUILD_EVERY)
      this.build();
  }

  private build() {
    const pieces = this.hls?.levels[0]?.details?.fragments.map<Piece>(f => ({
      start: f.start,
      duration: f.duration,
      at: f.programDateTime,
      url: f.url,
      part: f.cc,
      init: f.initSegment?.url ?? null,
    }));
    if (!pieces) return;
    const opened = !this.table;
    this.stale = false;
    this.builtAt = performance.now();
    this.table = buildTable(pieces);
    if (opened) this.on.onTable();
  }

  private async openSafari(url: string, run: number) {
    const r = await fetch(url, { cache: 'no-store' });
    const text = r.ok ? await r.text() : '';
    if (run !== this.run) return;
    if (!r.ok) return this.on.onError({ kind: 'playlist', status: r.status });
    this.video.src = url;
    this.table = buildTable(readPlaylist(text));
    this.on.onTable();
  }

  private broke = () => {
    // hls.js tells its own.
    if (!this.safari || !this.table) return;
    const code = this.video.error?.code;
    const kinds = { 3: 'broken', 4: 'codec' } as const;
    this.on.onError({
      kind: kinds[code as 3 | 4] ?? 'network',
      status: 0,
    });
  };

  // ---- moving

  /** Where it is, or will be. */
  get at() {
    return this.wanted ?? this.video.currentTime;
  }

  /** It went where it was asked to. */
  get arrived() {
    const { video, wanted } = this;
    if (wanted === null) return true;
    if (video.readyState < 1 || video.seeking) return false;
    if (Math.abs(video.currentTime - wanted) > 0.75) return false;
    this.wanted = null;
    return true;
  }

  get item() {
    return this.table && itemAt(this.table, this.at);
  }

  time(media = this.at) {
    return this.table && timeAt(this.table, media);
  }

  seek(media: number) {
    const ready = this.video.readyState >= 1;
    if (this.hls && (!this.reading || !ready)) this.read(media);
    this.wanted = ready ? null : media;
    if (ready) this.video.currentTime = media;
  }

  private land = () => {
    // hls.js starts where it began reading.
    if (this.wanted !== null && this.safari)
      this.video.currentTime = this.wanted;
  };

  /** Reads on, after stopReading or an error. */
  read(from = this.at) {
    this.reading = true;
    this.hls?.startLoad(from);
  }

  stopReading() {
    if (this.reading) this.hls?.stopLoad();
    this.reading = false;
  }

  get isReading() {
    return this.reading || !this.hls;
  }

  /** After an error in the browser's decoder. */
  recover() {
    this.reading = true;
    this.hls?.recoverMediaError();
  }

  /** The same time ahead at every speed. */
  readAhead(times: number) {
    if (!this.hls) return;
    this.hls.config.maxBufferLength = this.ahead * times;
    this.hls.config.maxMaxBufferLength = 2 * this.ahead * times;
  }

  close() {
    this.run++;
    this.table = null;
    this.wanted = null;
    this.reading = false;
    this.stale = false;
    this.hls?.destroy();
    this.hls = null;
    if (!this.video.getAttribute('src')) return;
    this.video.removeAttribute('src');
    this.video.load();
  }

  end() {
    this.close();
    this.video.removeEventListener('loadedmetadata', this.land);
    this.video.removeEventListener('error', this.broke);
  }
}
