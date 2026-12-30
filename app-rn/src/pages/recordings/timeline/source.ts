// Which cameras are shown where several recorded: the button's name for it, and what a press does.
import { recordingsApi } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import type { EngineEvent } from './engine/engineTypes';
import type { Session } from './session';
import { keep } from './state';

type Sources = Extract<EngineEvent, { type: 'sources' }>;

export class Source {
  private sources: Sources | null = null;

  constructor(private s: Session) {}

  /** The car's setting may have been changed elsewhere. */
  read() {
    recordingsApi
      .dashcamView()
      .then(on => {
        if (on !== undefined && on !== this.s.view.composable) this.use(on);
      })
      .catch(() => undefined);
  }

  private use(on: boolean) {
    keep({ composable: on });
    this.s.set({ composable: on, compose: on });
  }

  /** The car's own setting, which every other player follows too. */
  setComposable(on: boolean) {
    recordingsApi.setDashcamView(on).catch(() => undefined);
    this.use(on);
  }

  heard(sources: Sources) {
    this.sources = sources;
    this.s.set({ composeSupported: sources.supported });
    this.name();
  }

  /** Dashcam view, 360°, the windshield camera, and round again where both are there. */
  next() {
    const s = this.sources;
    if (!s) return;
    // Already asked for and not shown: these two can't be joined here, so on to 360°.
    if (!s.composed && s.windshield && s.offered && !this.s.view.compose)
      return this.s.set({ compose: true });
    const prefer = s.composed || s.windshield ? null : 'oemDashcam';
    keep({ prefer });
    this.s.set({ prefer, compose: false });
  }

  name() {
    const s = this.sources;
    this.s.set({
      source: !s?.several
        ? null
        : tr(
            s.composed
              ? 'tlview.sourceDash'
              : s.windshield
              ? 'tlview.sourceOem'
              : 'tlview.sourceMosaic',
          ),
    });
  }
}
