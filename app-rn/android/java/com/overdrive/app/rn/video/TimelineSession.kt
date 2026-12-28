package com.overdrive.app.rn.video

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.text.format.DateFormat
import android.view.MotionEvent
import android.view.Surface
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityManager
import android.widget.FrameLayout
import com.overdrive.app.R
import com.overdrive.app.config.UnifiedConfigManager
import com.overdrive.app.ui.timeline.ClipSpec
import com.overdrive.app.ui.timeline.ClipSpecLoader
import com.overdrive.app.ui.timeline.GapReasons
import com.overdrive.app.ui.timeline.MomentLabels
import com.overdrive.app.ui.timeline.MomentText
import com.overdrive.app.ui.timeline.StripData
import com.overdrive.app.ui.timeline.StripModel
import com.overdrive.app.ui.timeline.TimelineNav
import com.overdrive.app.ui.timeline.TimelinePrefs
import com.overdrive.app.ui.timeline.TimelineRepository
import com.overdrive.app.ui.timeline.TimelineStripView
import com.overdrive.app.ui.timeline.TlCameraLabelsView
import com.overdrive.app.ui.timeline.TlMark
import com.overdrive.app.ui.timeline.TlPlayerBox
import com.overdrive.app.ui.timeline.TlRoad
import com.overdrive.app.ui.timeline.TlSegment
import com.overdrive.app.ui.timeline.player.DashcamFollower
import com.overdrive.app.ui.timeline.player.PlaybackPlan
import com.overdrive.app.ui.timeline.player.TimelinePlayer
import com.overdrive.app.ui.timeline.player.VideoPipeline
import com.overdrive.app.ui.timeline.view.TimelineVideoView
import com.overdrive.app.ui.view.PlaybackDewarp
import com.overdrive.app.ui.view.ZoomableVideoView
import com.overdrive.app.util.DaemonHttpClient
import java.io.File
import java.net.URLEncoder
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors

/**
 * The Recordings timeline behind the React Native page: the player, the strip and the day's data, with the classic
 * TimelineFragment's rules. What the page draws around them goes out through [Ui]. Main thread only.
 */
class TimelineSession(private val ctx: Context, private val ui: Ui) {
    interface Ui {
        /** One value of what the page shows; unchanged ones are dropped. */
        fun set(key: String, value: Any?)
        fun toast(text: String, kind: String)
        fun openLive()
    }

    private val main = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor { r -> Thread(r, "TimelineIo").apply { isDaemon = true } }
    private var repo: TimelineRepository? = TimelineRepository()
    private var specs: ClipSpecLoader? = ClipSpecLoader()
    private val videoView = TimelineVideoView(ctx)
    private val labels = TlCameraLabelsView(ctx)
    private val strip = TimelineStripView(ctx)
    private var player: TimelinePlayer? = null
    private var follower: DashcamFollower? = null
    // Bumped on close: callbacks of a closed session are dropped.
    private var viewGen = 0

    /** The picture: 4:3 as the page sizes it. */
    val box = TlPlayerBox(ctx).apply { theater = true }
    val stripView: View get() = strip

    private var speed = 1
    private var skipQuiet = TimelinePrefs.skipQuiet(ctx)
    private var continueNext = TimelinePrefs.continueNext(ctx)
    private var preferSource: String? = TimelinePrefs.preferredSource(ctx)
    // Dashcam view: where it can be composed the leader plays the 360° clips and the windshield clip follows. The
    // source chip turns it off for this session.
    private var dashcamPref = false
    private var dashcamView = false
    private var dashcamSupported = false
    private var appliedPrefer: String? = PREFER_UNSET
    private var dashcamCheckedAt = 0L
    private var compose = DashcamFollower.Compose.PENDING
    private var filterKey = MomentText.FILTER_ALL
    private var spanMs = DEFAULT_SPAN_MS
    private var camera = ZoomableVideoView.Quadrant.ALL
    private var dewarpStrength = -1

    private var shown = false
    private var menuOpen = false
    private var controlsShown = true
    private var playerState: TimelinePlayer.State = TimelinePlayer.State.IDLE
    private var playing = false
        set(v) {
            field = v
            ui.set("running", v)
        }
    private var positionMs = UNSET
    private var currentSeg: TlSegment? = null
    @Volatile private var shareInFlight = false
    private var families: List<String> = emptyList()
    private var activeFamily: String? = null
    private var scrubbing = false
        set(v) {
            field = v
            ui.set("scrubbing", v)
        }
    private var scrubWasPlaying = false
    private var autoPositionPending = false
    private var lastDayReported = UNSET
    private var lastErrorToastAt = 0L
    private val reducedMotion = isReducedMotion()
    // The gap card: why there is no footage, and "Next event in …".
    private var gapText: String? = null
    private var gapNext: String? = null
    private var gapTargetMs = UNSET
    // The explicit seek the gap card describes (UNSET when hidden), and whether it sits on a clip still recording.
    private var seekGapAt = UNSET
    private var flashedGapText: String? = null
    private var seekGapLive = false
    // Waiting for a clip to be saved (Play on a held live moment, or playback ran out at the newest clip while
    // recording): the player starts it by itself; the button shows Pause and cancels the wait.
    private var liveFollow = false
        set(v) {
            field = v
            updatePlayIcon(playerState == TimelinePlayer.State.PLAYING)
        }
    // The unanalysed or damaged clip whose sliver the card names: once analysed, the playhead lands on it.
    private var seekGapSliver: String? = null
    // The clip that just failed: the player follows past it, so it isn't footage still to play.
    private var failedSegId: String? = null
    // Playback (not a seek) ran into the last ENDED/ERROR: an error that follows may still start a wait.
    private var endedWhilePlaying = false
    private var notInClipHintFor: String? = null
    // The renderer's decoder surface, handed back to the player when the hidden timeline shows again.
    private var decoderSurface: Surface? = null
    private var detachedWhileHidden = false
    // A picked day not loaded yet: its best moment is aimed at once its data arrives.
    private var pendingDayMs = UNSET
    // Position-path early outs: the chip, current moment and day are recomputed only when their inputs change.
    private var chipKnown = false
    private var chipMark: TlMark? = null
    private var chipRoad: TlRoad? = null
    private var momentKeyList: List<TlSegment>? = null
    private var momentKeySeg: String? = null
    private var momentFrom = Long.MAX_VALUE
    private var momentTo = Long.MIN_VALUE
    private var lastDayEnd = UNSET
    private var lastDayTz: TimeZone? = null
    // Skip quiet driving picks 1x or 8x itself: the strip extrapolates at the rate the reports show.
    private var lastPosWall = UNSET
    private var lastPosAt = 0L
    private var autoSpeed = 1

    // Derived from the latest snapshot.
    private var marks: List<TlMark> = emptyList()
    private var road: List<TlRoad> = emptyList()
    private var maxMarkSpan = 0L
    private var markKinds: Map<String, Set<String>> = emptyMap()
    private var moments: List<TlSegment> = emptyList()
    private var currentMomentId: String? = null
    private var timeFormat: SimpleDateFormat? = null
    private var lastStripData: StripData? = null
    private val percentFormat = NumberFormat.getPercentInstance()

    private val hideControls = Runnable { if (!menuOpen) setControlsVisible(false) }
    private val showBuffering = Runnable { ui.set("buffering", true) }
    private val fadeLabelsIn = Runnable { labels.animate().alpha(1f).setDuration(FADE_MS).start() }

    val currentWallMs: Long get() = positionMs

    private fun getString(id: Int, vararg args: Any): String = ctx.getString(id, *args)

    /**
     * Opens at [atMs] (a link plays; its [endMs] sets the zoom), or where it was left, or at the newest moment once
     * the day loads.
     */
    fun start(atMs: Long, endMs: Long, muted: Boolean?) {
        timeFormat = newTimeFormat(ctx, repo?.timeZone ?: TimeZone.getDefault())
        val match = ViewGroup.LayoutParams.MATCH_PARENT
        box.setBackgroundResource(R.drawable.tl_player_frame)
        box.addView(videoView, FrameLayout.LayoutParams(match, match))
        box.addView(labels, FrameLayout.LayoutParams(match, match))
        // While the controls are hidden the first tap only brings them back.
        box.revealOnTap = { !controlsShown }
        box.onTouchObserved = { ev -> if (ev.actionMasked == MotionEvent.ACTION_DOWN) keepControls() }
        labels.setNames(
            mapOf(
                ZoomableVideoView.Quadrant.FRONT to R.string.timeline_cam_front,
                ZoomableVideoView.Quadrant.RIGHT to R.string.timeline_cam_right,
                ZoomableVideoView.Quadrant.REAR to R.string.timeline_cam_rear,
                ZoomableVideoView.Quadrant.LEFT to R.string.timeline_cam_left,
            ).mapValues { getString(it.value).uppercase(Locale.getDefault()) }
        )
        strip.setReducedMotion(reducedMotion)
        strip.listener = stripListener

        val p = createPlayer(ctx)
        player = p
        videoView.onDecoderSurface = { surface ->
            decoderSurface = surface
            if (shown || !detachedWhileHidden) player?.setOutput(surface)
        }
        videoView.onDecoderSurfaceLost = {
            decoderSurface = null
            player?.setOutput(null)
        }
        videoView.onCameraTapped = ::onCameraTapped
        videoView.onTilesChanged = labels::setTiles
        p.setFrameSink(videoView)
        val f = createFollower(videoView, p)
        follower = f
        videoView.onFollowerSurfaceLost = { f.onSurfaceLost() }
        p.setSpecProvider { seg -> specs?.specFor(seg) }
        p.setSpeed(speed)
        p.setSkipQuietDriving(skipQuiet)
        p.setContinueAcrossGaps(continueNext)
        applyLeaderPrefer()
        loadDashcamView()
        if (muted == null) loadMutePreference() else p.setMuted(muted)

        val now = System.currentTimeMillis()
        if (atMs > 0L && endMs > atMs) {
            spanMs = ((endMs - atMs) * END_SPAN_FACTOR).toLong().coerceIn(MIN_SPAN_MS, MAX_SPAN_MS)
        }
        val from = atMs.takeIf { it > 0L } ?: TimelinePrefs.lastPosition(ctx, now)
        autoPositionPending = from == null
        val start = (from ?: (now - AUTO_FALLBACK_MS)).coerceAtMost(now)
        positionMs = start
        strip.setSpan(spanMs, false)
        setSpanState(spanMs)
        applyFilterToStrip()
        ui.set("filter", filterKey)
        ui.set("load", TimelineRepository.LoadState.LOADING.name)
        sendSpeed()
        repo?.includeTime(start)
        pushStripData(repo?.currentSnapshot)
        p.seekTo(start, true)
        strip.setPlayback(start, false, speed)
        if (atMs > 0L) p.play()
        repo?.ensureLoaded(start - spanMs / 2, start + spanMs / 2)
        repo?.setListener(repoListener)
        reportDay(start)
        updatePlayIcon(false)
        setControlsVisible(true)
        sendDays()
    }

    /** Hidden, it pauses and stops polling; shown again it is as it was. */
    fun setShown(on: Boolean) {
        if (on == shown) return
        shown = on
        if (!on) {
            leave()
            menuOpen = false
            // The decoder goes after the player's surface grace (the List may need it); a held card keeps it, so
            // showing again doesn't re-run that seek as a playback gap.
            if (seekGapAt == UNSET) {
                detachedWhileHidden = true
                player?.setOutput(null)
            }
            return
        }
        if (detachedWhileHidden) {
            detachedWhileHidden = false
            decoderSurface?.let { player?.setOutput(it) }
        }
        resume()
        setControlsVisible(true)
    }

    fun onHostPause() {
        if (shown) leave()
    }

    fun onHostResume() {
        if (shown) resume()
    }

    private fun resume() {
        repo?.setActive(true)
        refreshDewarpStrength()
        follower?.setVisible(true)
    }

    // Playback pauses and a pending "plays once saved" is cancelled.
    private fun leave() {
        liveFollow = false
        player?.pause()
        main.removeCallbacks(hideControls)
        // No windshield decode while the screen isn't shown: the follower and its Surface go now.
        follower?.setVisible(false)
        repo?.setActive(false)
        TimelinePrefs.saveLastPosition(ctx, currentWallMs, System.currentTimeMillis())
    }

    fun close() {
        if (shown) leave()
        viewGen++
        main.removeCallbacksAndMessages(null)
        repo?.setListener(null)
        strip.listener = null
        // Follower before the view: its decoder stops before the renderer frees the Surface it draws into.
        follower?.let { runCatching { it.release() } }
        follower = null
        videoView.onFollowerSurfaceLost = null
        player?.let { p ->
            runCatching { p.setFrameSink(null) }
            runCatching { p.release() }
        }
        player = null
        videoView.onDecoderSurface = null
        videoView.onDecoderSurfaceLost = null
        videoView.onCameraTapped = null
        videoView.onTilesChanged = null
        runCatching { videoView.release() }
        (box.parent as? ViewGroup)?.removeView(box)
        (strip.parent as? ViewGroup)?.removeView(strip)
        repo?.release()
        repo = null
        specs?.release()
        specs = null
        io.shutdownNow()
    }

    fun jumpTo(wallMs: Long, play: Boolean) {
        if (wallMs > 0L) jump(wallMs, play)
    }

    /** [day] as 2026-12-23: opens the day's best moment. */
    fun pickDay(day: String) {
        val tz = repo?.timeZone ?: return
        val at = runCatching { dayFormat(tz).parse(day)?.time }.getOrNull() ?: return
        repo?.let { jumpToDay(it.dayStartOf(at + 12 * HOUR_MS)) }
    }

    /** The day list is re-read only every few minutes: fresh marks for today while the calendar is open. */
    fun refreshDays() {
        repo?.refreshDays()
    }

    fun togglePlay() {
        val p = player ?: return
        keepControls()
        if (liveFollow) {
            // Pause while waiting for the saved clip: nothing starts by itself (the card stays as a note).
            liveFollow = false
            p.pause()
            return
        }
        val held = seekGapAt
        if (!playing && held != UNSET && seekGapLive) {
            // Still being recorded here: start it as soon as its saved clip appears (the card stays).
            liveFollow = true
            p.followFrom(held)
            return
        }
        if (!playing && playerState == TimelinePlayer.State.ENDED) {
            val wait = liveTailWait(positionMs)
            if (wait != UNSET) {
                // Ran out at the newest clip while one is recording: say so; the saved clip starts by itself.
                handleSeekGap(wait, UNSET)
                liveFollow = true
                p.followFrom(positionMs, inside = false)
                return
            }
        }
        hideGapHint()
        if (playing) p.pause() else p.play()
    }

    /** The next (1) or previous (-1) moment the filter lets through. */
    fun step(by: Int) {
        keepControls()
        val times = filteredMomentTimes(repo?.currentSnapshot)
        val to = if (by > 0) TimelineNav.nextMoment(times, currentWallMs) else TimelineNav.prevMoment(times, currentWallMs)
        if (to != null) jump(to, playing)
    }

    /** The gap card's second line. */
    fun toNextFootage() {
        if (gapTargetMs > 0L) jump(gapTargetMs, true)
    }

    /** Dashcam view -> 360° -> Dashcam front -> Dashcam view (only where it can be composed). */
    fun switchSource() {
        keepControls()
        val toView = !dashcamViewShown() && isOemFamily(activeFamily) && dashcamViewAt(currentWallMs)
        if (!toView) {
            preferSource = if (!dashcamViewShown() && !isOemFamily(activeFamily)) TYPE_OEM else null
            TimelinePrefs.setPreferredSource(ctx, preferSource)
        }
        setDashcamView(toView)
    }

    fun setFilter(key: String) {
        filterKey = key
        ui.set("filter", key)
        applyFilterToStrip()
        pushStripData(repo?.currentSnapshot)
        rebuildMoments()
    }

    fun setSpan(span: Long) {
        setSpanState(span)
        strip.setSpan(spanMs, !reducedMotion)
    }

    private fun setSpanState(span: Long) {
        spanMs = span.coerceIn(MIN_SPAN_MS, MAX_SPAN_MS)
        ui.set("span", spanMs.toDouble())
    }

    fun retry() {
        repo?.retry()
    }

    fun setMenuOpen(open: Boolean) {
        menuOpen = open
        if (open) main.removeCallbacks(hideControls) else scheduleControlsHide()
    }

    /** A touch on the picture or its controls: they stay a while longer. */
    fun keepControls() {
        setControlsVisible(true)
        scheduleControlsHide()
    }

    fun setPlaybackSpeed(next: Int) {
        val p = player ?: return
        if (next !in SPEEDS || next == speed) return
        speed = next
        p.setSpeed(speed)
        strip.setPlayback(currentWallMs, playing, speed)
        speedChanged()
    }

    fun setSkipQuiet(on: Boolean) {
        skipQuiet = on
        player?.setSkipQuietDriving(on)
        TimelinePrefs.setSkipQuiet(ctx, on)
        speedChanged()
    }

    fun setContinueNext(on: Boolean) {
        continueNext = on
        player?.setContinueAcrossGaps(on)
        TimelinePrefs.setContinueNext(ctx, on)
        if (on) hideGapHint()
        sendSpeed()
    }

    /** The saved default, and this session with it. */
    fun setDashcamDefault(on: Boolean) {
        dashcamPref = on
        runCatching { io.execute { UnifiedConfigManager.setDashcamViewDefault(on) } }
        setDashcamView(on)
        sendSpeed()
    }

    // Rate and skip quiet are part of the Dashcam view's availability.
    private fun speedChanged() {
        pushFollowerState()
        applyLeaderPrefer()
        refreshSourceChip()
        sendSpeed()
    }

    private fun sendSpeed() {
        ui.set(
            "speed",
            mapOf(
                "rate" to speed,
                "skipQuiet" to skipQuiet,
                "continueNext" to continueNext,
                "dashcam" to dashcamPref,
                "dashcamOffered" to dashcamSupported,
            ),
        )
    }

    /**
     * The clip under the playhead as a file to share. [done] gets it, or null and why not: "unavailable",
     * "recording", "busy" or "failed".
     */
    fun clipToShare(done: (File?, String?) -> Unit) {
        val seg = currentSeg
        when {
            seg == null || !seg.available -> return done(null, "unavailable")
            seg.end == null -> return done(null, "recording")
            shareInFlight -> return done(null, "busy")
        }
        shareInFlight = true
        SHARE.execute {
            val file = try { downloadSegmentForShare(seg!!) } finally { shareInFlight = false }
            main.post { done(file, if (file == null) "failed" else null) }
        }
    }

    // Codec list and config reads: off the UI thread.
    private fun loadDashcamView() {
        val gen = viewGen
        io.execute {
            val ok = DashcamFollower.supported()
            val pref = UnifiedConfigManager.isDashcamViewDefault()
            main.post {
                if (gen != viewGen) return@post
                dashcamSupported = ok
                dashcamPref = pref
                setDashcamView(pref && ok)
                sendSpeed()
            }
        }
    }

    // Player callbacks may arrive on its threads; those of a closed session are dropped.
    private fun onUi(gen: Int, block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            if (gen == viewGen) block()
        } else {
            main.post { if (gen == viewGen) block() }
        }
    }

    private fun dayFormat(tz: TimeZone) = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = tz }

    private fun dayKey(day: Long): String =
        dayFormat(repo?.timeZone ?: TimeZone.getDefault()).format(Date(day + 12 * HOUR_MS))

    /** The date pill: "Today · Sat 15 Nov". */
    private fun sendDay(day: Long) {
        val r = repo ?: return
        val today = r.dayStartOf(System.currentTimeMillis())
        val near = when (day) {
            today -> R.string.timeline_today
            r.dayStartOf(today - 12 * HOUR_MS) -> R.string.timeline_yesterday
            else -> null
        }
        val date = dayLabel(day)
        ui.set("day", dayKey(day))
        ui.set("dayText", if (near == null) date else getString(R.string.timeline_gap_fmt, getString(near), date))
    }

    /** What the calendar marks: [known] false means the day list couldn't be read, so every day stays open. */
    private fun sendDays() {
        val r = repo ?: return
        val now = System.currentTimeMillis()
        // Loaded days with playable clips: fresher than the day list for today, and there if it failed.
        val footage = HashSet<Long>()
        r.currentSnapshot?.segments?.forEach { s ->
            val end = s.end
            if (s.available && end != null && end > s.start) {
                footage.add(r.dayStartOf(s.start))
                footage.add(r.dayStartOf(end - 1L))
            }
        }
        val stats = r.dayStats
        stats?.forEach { (day, st) -> if (st.footageMs > 0L) footage.add(day) }
        ui.set(
            "days",
            mapOf(
                "known" to (stats != null),
                "min" to dayKey(r.dayStartOf(minOf(r.minMs, now))),
                "footage" to footage.sorted().map(::dayKey),
                "alerts" to footage.filter { (stats?.get(it)?.alerts ?: 0) > 0 }.sorted().map(::dayKey),
            ),
        )
    }

    // A picked day opens where the web's bestTargetInDay would; an unloaded day is aimed again once it loads.
    // Playback that was running carries on there.
    private fun jumpToDay(day: Long) {
        val r = repo ?: return
        r.includeTime(day)
        val snap = r.currentSnapshot
        jump(bestTargetInDay(day, snap), playing)
        if (snap == null || day !in snap.loadedDays) pendingDayMs = day
    }

    private fun maybeAimPendingDay(snap: TimelineRepository.Snapshot) {
        val day = pendingDayMs
        if (day == UNSET || day !in snap.loadedDays) return
        val t = bestTargetInDay(day, snap)
        pendingDayMs = UNSET
        // A wait for the day's clips keeps the player's own intent to play, whatever the button shows meanwhile.
        if (t != positionMs) jump(t, playing)
    }

    /** The snapshot's loaded days as merged [from, to) wall spans: a seek while playing elsewhere waits for its clips. */
    private fun loadedSpans(snap: TimelineRepository.Snapshot): LongArray {
        val r = repo ?: return LongArray(0)
        val out = ArrayList<Long>(snap.loadedDays.size * 2)
        for (d in snap.loadedDays.sorted()) {
            val e = r.nextDayStart(d)
            if (out.isNotEmpty() && out[out.size - 1] >= d) out[out.size - 1] = maxOf(out[out.size - 1], e)
            else {
                out.add(d)
                out.add(e)
            }
        }
        return out.toLongArray()
    }

    private fun bestTargetInDay(day: Long, snap: TimelineRepository.Snapshot?): Long {
        val r = repo ?: return day
        val next = r.nextDayStart(day)
        val segs = snap?.segments.orEmpty()
        val newest = segs.asSequence()
            .filter { MomentText.isMoment(it.type) && it.start >= day && it.start < next && passesFilter(it) }
            .maxOfOrNull { it.start }
        val latest = segs.filter { it.available && it.end != null && it.start < next && it.end > day }
            .maxByOrNull { it.end ?: 0L }
        return TimelineNav.bestInDay(listOfNotNull(newest), latest?.start, latest?.end, day, next, System.currentTimeMillis())
    }

    private fun createFollower(vv: TimelineVideoView, p: TimelinePlayer): DashcamFollower {
        val gen = viewGen
        val out = object : DashcamFollower.Output {
            override fun open(onSurface: (Surface?) -> Unit): Boolean = vv.openFollowerInput(onSurface)
            override fun close() = vv.closeFollowerInput()
            override fun setShown(on: Boolean) = vv.setFollowerShown(on)
            override fun setVideoSize(w: Int, h: Int) = vv.setFollowerVideoSize(w, h)
            override fun frames(): Int = vv.followerFrames()
            override fun frameNs(): Long = vv.followerFrameNs()
        }
        val leader = object : DashcamFollower.Leader {
            override fun wallNowMs(): Long = p.wallNowMs()
            override fun clockRunning(): Boolean = p.clockRunning
            override fun codec() = p.decoderConfig()
        }
        val f = DashcamFollower(out, leader,
            object : DashcamFollower.Listener {
                override fun onUnavailable() = onUi(gen) {
                    dashcamSupported = false
                    setDashcamView(false)
                }

                override fun onCompose(state: DashcamFollower.Compose) = onUi(gen) {
                    compose = state
                    if (state == DashcamFollower.Compose.BLOCKED) {
                        videoView.cancelCompositeHold()
                    }
                    applyLeaderPrefer()
                    refreshSourceChip()
                }
            })
        repo?.currentSnapshot?.let { f.setSegments(it.segments) }
        return f
    }

    /** Dashcam view on/off for this session; the leader plays the 360° clips where it can be composed. */
    private fun setDashcamView(on: Boolean) {
        dashcamView = on
        follower?.setEnabled(on)
        applyLeaderPrefer()
        refreshSourceChip()
    }

    /** Off, or nothing to compose here: exactly the saved source choice, as before the Dashcam view. */
    private fun applyLeaderPrefer() {
        // The follower can't compose here (failed, bailed out, unsupported pair): the saved choice, as before.
        val blocked = compose == DashcamFollower.Compose.BLOCKED
        val want = if (dashcamView && !blocked && dashcamViewAt(currentWallMs)) null else preferSource
        if (want == appliedPrefer) return
        // Front -> 360° only to feed the composite: no visible 360° step, one crossfade into the Dashcam view.
        if (want == null && appliedPrefer == TYPE_OEM && dashcamView && isOemFamily(activeFamily)) {
            videoView.holdForComposite(COMPOSITE_HOLD_MS)
        }
        appliedPrefer = want
        player?.setPreferredSource(want)
    }

    // Availability moves with the playhead and with sidecars landing in the cache: looked at about once a second.
    private fun recheckDashcamView() {
        if (!dashcamView) return
        val now = SystemClock.uptimeMillis()
        if (now - dashcamCheckedAt < DASHCAM_CHECK_MS) return
        dashcamCheckedAt = now
        applyLeaderPrefer()
        refreshSourceChip()
    }

    /** The Dashcam view is drawn now (the follower says so), not merely possible. */
    private fun dashcamViewShown(): Boolean =
        dashcamView && !isOemFamily(activeFamily) &&
            compose == DashcamFollower.Compose.COMPOSING

    private fun followerState(state: TimelinePlayer.State) = when (state) {
        TimelinePlayer.State.PLAYING -> DashcamFollower.LeaderState.PLAYING
        TimelinePlayer.State.PAUSED -> DashcamFollower.LeaderState.PAUSED
        TimelinePlayer.State.BUFFERING -> DashcamFollower.LeaderState.BUFFERING
        TimelinePlayer.State.SCRUBBING -> DashcamFollower.LeaderState.SCRUBBING
        TimelinePlayer.State.ENDED -> DashcamFollower.LeaderState.ENDED
        else -> DashcamFollower.LeaderState.OTHER
    }

    private fun pushFollowerState() {
        follower?.setLeaderState(followerState(playerState), speed.toFloat(), skipQuiet)
    }

    /**
     * Contract #1414 section 4 at [wall], the same verdict the follower reaches: a grid-tagged 360° clip and a
     * windshield clip, both writer-anchored, |rate| <= 2, no skip quiet, a format pair that runs here. The seam
     * the plan bridges counts only to stay in the view, never to enter it (no flip-flop at a boundary).
     */
    private fun dashcamViewAt(wall: Long): Boolean {
        if (!dashcamSupported || !dashcamPref || speed > 2 || skipQuiet) return false
        val f = follower
        val segs = repo?.currentSnapshot?.segments ?: return false
        var mosaic = false
        var oem = false
        val seam = if (compose == DashcamFollower.Compose.COMPOSING)
            PlaybackPlan.SEAM_MS else 0L
        for (sg in segs) {
            val end = sg.end ?: continue
            if (!sg.available || wall < sg.start - seam || wall >= end + seam || sg.spanSrc != "writer") continue
            // The pair verdict for the windshield clip at this instant only.
            if (PlaybackPlan.oem(sg)) {
                if (f == null || !f.pairBlockedFor(sg)) oem = true
            } else if (specs?.cached(sg)?.grid != null) mosaic = true
            if (mosaic && oem) return true
        }
        return false
    }

    private fun createPlayer(ctx: Context): TimelinePlayer {
        val gen = viewGen
        return TimelinePlayer(ctx, object : TimelinePlayer.Listener {
            override fun onPosition(wallMs: Long, playing: Boolean) =
                onUi(gen) { handlePosition(wallMs, playing) }

            override fun onState(state: TimelinePlayer.State) = onUi(gen) { handleState(state) }

            override fun onItemChanged(seg: TlSegment?, spec: ClipSpec?) =
                onUi(gen) { handleItem(seg, spec) }

            override fun onSources(families: List<String>, active: String?) =
                onUi(gen) { handleSources(families, active) }

            override fun onGap(fromWall: Long, toWall: Long) = onUi(gen) { handleGap(fromWall, toWall) }

            override fun onSeekGap(atWall: Long, nextWall: Long) = onUi(gen) { handleSeekGap(atWall, nextWall) }

            override fun onSeekGapSkipped(atWall: Long, nextWall: Long) = onUi(gen) {
                flashSkippedGap(atWall)
                strip.glideTo(nextWall)
            }

            override fun onError(seg: TlSegment?, message: String) = onUi(gen) { handleError(seg, message) }

            override fun onVideoSize(w: Int, h: Int) = onUi(gen) { videoView.setVideoSize(w, h) }
            // The wait expired: a clip landing later should show its frame, not wait on a follow that's gone.
            override fun onFollowDropped() = onUi(gen) { liveFollow = false }
            // The leader never loses to the follower: drop it and its format pair.
            override fun onDecoderError() = onUi(gen) { follower?.onLeaderDecoderError() }
        })
    }

    private fun handlePosition(wallMs: Long, isPlaying: Boolean) {
        positionMs = wallMs
        // Paused steps and seeks: the follower answers at once rather than on its next tick.
        if (!isPlaying && dashcamView) follower?.poke()
        recheckDashcamView()
        if (!scrubbing && playing != isPlaying) {
            playing = isPlaying
        }
        if (!scrubbing) strip.setPlayback(wallMs, isPlaying, stripSpeed(wallMs, isPlaying))
        if (gapTargetMs > 0L && wallMs >= gapTargetMs - GAP_SLACK_MS) hideGapHint()
        updateObjectChip(wallMs)
        updateCurrentMoment(wallMs)
        reportDay(wallMs)
    }

    // Skip quiet driving runs quiet drives at the skim speed and events at 1x: the strip follows the reported rate.
    private fun stripSpeed(wallMs: Long, isPlaying: Boolean): Int {
        if (!skipQuiet) return speed
        val now = SystemClock.uptimeMillis()
        val prevWall = lastPosWall
        val dt = now - lastPosAt
        lastPosAt = now
        lastPosWall = wallMs
        val dw = wallMs - prevWall
        if (isPlaying && prevWall != UNSET && dt in 20L..500L && dw >= 0L) {
            autoSpeed = if (dw > dt * 3) VideoPipeline.SKIM_SPEED.toInt() else 1
        }
        return autoSpeed
    }

    // Waiting for a clip shows Pause too: a tap then cancels the wait.
    private fun updatePlayIcon(isPlaying: Boolean) = ui.set("playing", isPlaying || liveFollow)

    private fun handleState(state: TimelinePlayer.State) {
        val prev = playerState
        playerState = state
        pushFollowerState()
        val isPlaying = state == TimelinePlayer.State.PLAYING
        if (!scrubbing && playing != isPlaying) {
            playing = isPlaying
        }
        // Ran out at the newest clip while one is recording: the player waits for it; say so (Pause cancels).
        val ranOut = (state == TimelinePlayer.State.ENDED || state == TimelinePlayer.State.ERROR) &&
            (prev == TimelinePlayer.State.PLAYING || prev == TimelinePlayer.State.BUFFERING)
        if (state != prev) endedWhilePlaying = ranOut
        if (ranOut && !scrubbing && seekGapAt == UNSET) {
            val wait = liveTailWait(positionMs)
            if (wait != UNSET) {
                handleSeekGap(wait, UNSET)
                liveFollow = true
            }
        }
        updatePlayIcon(isPlaying)
        main.removeCallbacks(showBuffering)
        if (state == TimelinePlayer.State.BUFFERING) {
            main.postDelayed(showBuffering, BUFFERING_DELAY_MS)
        } else {
            ui.set("buffering", false)
        }
        if (isPlaying) {
            // Playing under a held card (e.g. a follow started elsewhere): its cause is gone.
            if (seekGapAt != UNSET) hideGapHint()
            scheduleControlsHide()
        } else if (state != TimelinePlayer.State.SCRUBBING) {
            main.removeCallbacks(hideControls)
            setControlsVisible(true)
        }
    }

    private fun handleItem(seg: TlSegment?, spec: ClipSpec?) {
        currentSeg = seg
        follower?.setLeader(seg, seg != null && (spec ?: specs?.cached(seg))?.grid != null)
        if (dashcamView) {
            dashcamCheckedAt = 0L
            recheckDashcamView()
        }
        if (seg != null) {
            val resolved = spec ?: specs?.cached(seg) ?: ClipSpecLoader.fallback(seg)
            // While decoding continuously the player switches specs on the exact frame.
            if (!frameScheduled()) videoView.setClipSpecNow(resolved)
            if (resolved.single && camera != ZoomableVideoView.Quadrant.ALL && notInClipHintFor != seg.id) {
                notInClipHintFor = seg.id
                cameraName(camera)?.let { ui.toast(getString(R.string.timeline_cam_not_in_clip, it), "info") }
            }
            prefetchSpecsAround(seg.start)
        }
        // Camera names stay hidden under the gap card: the 2x2 tiles' corners meet where it sits.
        showLabels()
        updateCurrentMoment(positionMs)
    }

    private fun frameScheduled(): Boolean =
        playerState == TimelinePlayer.State.PLAYING || playerState == TimelinePlayer.State.BUFFERING

    private fun handleSources(list: List<String>, active: String?) {
        families = list
        activeFamily = active
        refreshSourceChip()
    }

    private fun refreshSourceChip() {
        ui.set("source", if (families.size < 2) null else getString(when {
            dashcamViewShown() -> R.string.timeline_source_dashcam_view
            isOemFamily(activeFamily) -> R.string.timeline_source_oem
            else -> R.string.timeline_source_mosaic
        }))
    }

    /** A user seek into unrecorded time: the playhead stays, the card says why, Play continues from [nextWall]. */
    private fun handleSeekGap(atWall: Long, nextWall: Long) {
        val d = cardData()
        val m = d?.let { runCatching { StripModel.build(it) }.getOrNull() }
        seekGapAt = atWall
        seekGapLive = m != null && m.liveSince != Long.MIN_VALUE && atWall >= m.liveSince
        // A new held moment: a sliver named for an earlier one doesn't carry over.
        seekGapSliver = null
        gapText = if (d != null && m != null) seekGapText(d, m, atWall) else getString(R.string.timeline_gap_no_footage)
        videoView.alpha = GAP_VIDEO_ALPHA
        gapTargetMs = if (nextWall > atWall) nextWall else UNSET
        gapNext = if (nextWall > atWall) getString(R.string.timeline_next_event_in, durationText(nextWall - atWall)) else null
        syncGapBox()
        setControlsVisible(true)
    }

    /** A move while playing skipped unrecorded time: say why for a moment while the next footage plays. */
    private fun flashSkippedGap(atWall: Long) {
        hideGapHint()
        val d = cardData()
        val m = d?.let { runCatching { StripModel.build(it) }.getOrNull() }
        val text = if (d != null && m != null) seekGapText(d, m, atWall) else getString(R.string.timeline_gap_no_footage)
        flashedGapText = text
        gapText = text
        syncGapBox()
        main.removeCallbacks(hideFlashedGap)
        main.postDelayed(hideFlashedGap, GAP_FLASH_MS)
    }

    // Only the flashed text: a card raised since then stays.
    private val hideFlashedGap = Runnable {
        val t = flashedGapText ?: return@Runnable
        flashedGapText = null
        if (seekGapAt == UNSET && gapText == t) {
            gapText = null
            syncGapBox()
        }
    }

    private fun syncGapBox() {
        ui.set("gap", gapText)
        ui.set("gapNext", gapNext)
        showLabels()
    }

    // Camera names stay hidden under the gap card: the 2x2 tiles' corners meet where it sits.
    private fun showLabels() {
        labels.visibility = if (currentSeg != null && gapText == null && gapNext == null) View.VISIBLE else View.INVISIBLE
    }

    private fun hideGapHint() {
        gapTargetMs = UNSET
        seekGapAt = UNSET
        seekGapLive = false
        liveFollow = false
        seekGapSliver = null
        gapText = null
        gapNext = null
        syncGapBox()
        videoView.alpha = 1f
    }

    /** The strip's data at the current moment (spans open at "now" reach the moving now, as the strip draws them). */
    private fun cardData(): StripData? {
        val d = lastStripData ?: return null
        val now = System.currentTimeMillis()
        return if (now <= d.now) d else d.copy(now = now, maxMs = maxOf(d.maxMs, now))
    }

    /**
     * Where to hold the card when playback ran out at [at]: the live band's start when it begins within a seam,
     * [at] when a recording is open but starts later; UNSET when not recording or footage follows.
     */
    private fun liveTailWait(at: Long): Long {
        val d = cardData() ?: return UNSET
        val m = runCatching { StripModel.build(d) }.getOrNull() ?: return UNSET
        if (m.liveSince == Long.MIN_VALUE || at == UNSET) return UNSET
        // Only footage the player can play: an unanalysed clip (no end yet) is still to come, like the live one;
        // a clip that just failed is skipped by the player.
        val failed = failedSegId
        if (d.segments.any { it.available && it.id != failed && it.end != null && it.end > it.start && it.end > at + StripModel.SEAM_TOLERANCE_MS }) return UNSET
        if (m.liveSince - at in 0..StripModel.SEAM_TOLERANCE_MS) return m.liveSince
        // A recording that starts later only follows with continue across gaps on.
        return if (continueNext) at else UNSET
    }

    /** The time a sliver's bar covers at the current zoom (8 dp from its start) plus a finger's slop. */
    private fun sliverSlopMs(): Long {
        val s = strip
        val w = s.width
        if (w <= 0) return StripModel.UNKNOWN_END_MS * 2
        val msPerPx = s.spanMs.toDouble() / w
        return maxOf(StripModel.UNKNOWN_END_MS * 2, (msPerPx * 12 * ctx.resources.displayMetrics.density).toLong())
    }

    /** What the strip draws under the playhead, in words: the same gap, reason and coverage as its label. */
    private fun seekGapText(d: StripData, m: StripModel, at: Long): String {
        // A sliver named before stays named while it is unanalysed (a zoom change narrows the touch slop).
        val prevSliver = seekGapSliver?.takeIf { id -> d.segments.any { it.id == id && it.available && (it.end == null || it.end <= it.start) } }
        seekGapSliver = prevSliver
        // The red live band, whatever a neighbouring sliver's touch slop says at this zoom.
        if (m.liveSince != Long.MIN_VALUE && at >= m.liveSince) return getString(R.string.timeline_recording_now)
        val slop = sliverSlopMs()
        fun unknownLength(t: TlSegment) = t.end == null || t.end <= t.start
        val sliver = d.segments.firstOrNull { it.available && unknownLength(it) && at >= it.start - slop && at < it.start + slop }
            // An unanalysed clip's footage runs on past its sliver, up to the gap's end.
            ?: indexOfInterval(m.gapStart, m.gapEnd, at).takeIf { it >= 0 }?.let { g ->
                d.segments.firstOrNull { it.available && it.indexing && unknownLength(it) &&
                    m.gapStart[g] - (it.start + StripModel.UNKNOWN_END_MS) in -StripModel.SEAM_TOLERANCE_MS..StripModel.SEAM_TOLERANCE_MS }
            }
        seekGapSliver = sliver?.id ?: prevSliver
        if (sliver != null) {
            return getString(if (sliver.indexing) R.string.timeline_gap_indexing else R.string.timeline_gap_damaged)
        }
        if (indexOfInterval(m.offStart, m.offEnd, at) >= 0) {
            val seg = d.segments.firstOrNull { !it.available && at >= it.start - 1_000L &&
                at < maxOf(it.end ?: 0L, it.start + StripModel.UNKNOWN_END_MS) + 1_000L }
            val vol = when (seg?.storage) {
                "USB" -> R.string.timeline_storage_usb
                "INTERNAL" -> R.string.timeline_storage_internal
                else -> R.string.timeline_storage_sd
            }
            return getString(R.string.timeline_unavailable_volume, getString(vol))
        }
        if (indexOfInterval(m.armStart, m.armEnd, at) >= 0) return getString(R.string.timeline_armed_hint)
        val noFootage = getString(R.string.timeline_gap_no_footage)
        val g = indexOfInterval(m.gapStart, m.gapEnd, at)
        if (g < 0) return noFootage
        val reasonRes = GapReasons.reasonRes(d, m.gapSource[g], m.gapIndex[g])
        val dur = GapReasons.durationText(ctx.resources, m.gapEnd[g] - m.gapStart[g])
        return if (reasonRes == R.string.timeline_gap_no_footage) {
            getString(R.string.timeline_gap_fmt, noFootage, dur)
        } else {
            getString(R.string.timeline_gap_fmt, noFootage, GapReasons.label(ctx.resources, dur, getString(reasonRes)))
        }
    }

    private fun indexOfInterval(start: LongArray, end: LongArray, t: Long): Int {
        for (i in start.indices) if (t >= start[i] && t < end[i]) return i
        return -1
    }

    private fun handleGap(fromWall: Long, toWall: Long) {
        if (toWall <= fromWall) return
        // Reported for a position the screen has since jumped away from (e.g. a picked day aimed again): stale.
        if (kotlin.math.abs(positionMs - fromWall) > GAP_STALE_MS && kotlin.math.abs(positionMs - toWall) > GAP_STALE_MS) return
        if (continueNext) {
            strip.glideTo(toWall)
            hideGapHint()
            return
        }
        gapTargetMs = toWall
        gapNext = getString(R.string.timeline_next_event_in, durationText(toWall - fromWall))
        syncGapBox()
        setControlsVisible(true)
    }

    private fun handleError(seg: TlSegment?, message: String) {
        failedSegId = seg?.id
        // The error lands after the state: playback that ran into a broken newest clip still waits for the next.
        if (endedWhilePlaying && !scrubbing && seekGapAt == UNSET && !liveFollow) {
            val wait = liveTailWait(positionMs)
            if (wait != UNSET) {
                handleSeekGap(wait, UNSET)
                liveFollow = true
            }
        }
        val gone = message == TimelinePlayer.MSG_GONE || message == TimelinePlayer.MSG_CHANGED
        // The strip still draws a vanished or rewritten clip: re-read its day (both, if it crosses midnight).
        if (gone && seg != null) {
            repo?.refreshAt(seg.start)
            seg.end?.let { repo?.refreshAt(it) }
        }
        val now = SystemClock.uptimeMillis()
        if (now - lastErrorToastAt < ERROR_TOAST_GAP_MS) return
        lastErrorToastAt = now
        val text = if (message == TimelinePlayer.MSG_GONE) R.string.timeline_clip_gone else R.string.timeline_clip_error
        ui.toast(getString(text), "error")
    }

    private fun jump(wallMs: Long, play: Boolean) {
        val p = player ?: return
        val r = repo ?: return
        val t = wallMs.coerceAtMost(System.currentTimeMillis())
        // Shown by hand: a pick on load is no longer wanted.
        autoPositionPending = false
        pendingDayMs = UNSET
        r.includeTime(t)
        hideGapHint()
        follower?.onLeaderSeek()
        p.seekTo(t, true)
        if (play) p.play()
        positionMs = t
        strip.glideTo(t)
        r.ensureLoaded(t - spanMs / 2, t + spanMs / 2)
        updateObjectChip(t)
        updateCurrentMoment(t)
        reportDay(t)
    }

    private fun prefetchSpecsAround(wallMs: Long) {
        val segs = repo?.currentSnapshot?.segments ?: return
        val near = segs.asSequence()
            .filter { it.available && it.end != null && it.end >= wallMs - SPEC_PREFETCH_BACK_MS }
            .take(SPEC_PREFETCH_COUNT)
            .toList()
        specs?.prefetch(near)
    }

    private fun loadMutePreference() {
        val app = ctx.applicationContext
        val gen = viewGen
        runCatching {
            io.execute {
                val prefs = app.getSharedPreferences(PLAYER_PREFS, Context.MODE_PRIVATE)
                // Same rule as the clip player: an explicit choice, else unmuted when audio is recorded.
                val muted = if (prefs.contains(PLAYER_PREF_MUTED)) {
                    prefs.getBoolean(PLAYER_PREF_MUTED, true)
                } else {
                    !runCatching {
                        UnifiedConfigManager.loadConfig()
                            .optJSONObject("recording")?.optBoolean("audioEnabled", false) == true
                    }.getOrDefault(false)
                }
                main.post { if (gen == viewGen) player?.setMuted(muted) }
            }
        }
    }

    /** Lens strength is read off the UI thread; a change also drops cached lens specs. */
    private fun refreshDewarpStrength() {
        val gen = viewGen
        runCatching {
            io.execute {
                val s = PlaybackDewarp.liveStrength()
                main.post {
                    if (gen != viewGen) return@post
                    val changed = dewarpStrength >= 0 && s != dewarpStrength
                    dewarpStrength = s
                    videoView.setDewarpStrength(s)
                    if (!changed) return@post
                    specs?.invalidate()
                    val seg = currentSeg ?: return@post
                    specs?.load(seg) { spec ->
                        if (gen == viewGen && currentSeg?.id == seg.id) videoView.setClipSpecNow(spec)
                    }
                }
            }
        }
    }

    private val stripListener = object : TimelineStripView.Listener {
        override fun onScrubStart() {
            autoPositionPending = false
            pendingDayMs = UNSET
            scrubbing = true
            // Waiting showed Pause: a drag then resumes on release, as it does while playing.
            val waiting = liveFollow
            scrubWasPlaying = playing || waiting
            hideGapHint()
            main.removeCallbacks(hideControls)
            setControlsVisible(true)
            player?.beginScrub(waiting)
        }

        override fun onScrub(wallMs: Long) {
            positionMs = wallMs
            player?.scrubTo(wallMs)
            updateObjectChip(wallMs)
            reportDay(wallMs)
        }

        override fun onScrubEnd(wallMs: Long) {
            scrubbing = false
            positionMs = wallMs
            player?.endScrub(wallMs)
            updateCurrentMoment(wallMs)
            TimelinePrefs.saveLastPosition(ctx, wallMs, System.currentTimeMillis())
            if (scrubWasPlaying) scheduleControlsHide()
        }

        override fun onMarkTapped(wallMs: Long, recId: String?) {
            jump(wallMs, true)
        }

        override fun onLiveTapped() {
            player?.pause()
            ui.openLive()
        }

        override fun onSpanChanged(spanMs: Long) {
            setSpanState(spanMs)
        }

        override fun onVisibleRange(fromMs: Long, toMs: Long) {
            repo?.ensureLoaded(fromMs, toMs)
        }

        override fun onSnapped(label: String?) {
            strip.setPillLabel(label)
        }
    }

    private fun pushStripData(snap: TimelineRepository.Snapshot?) {
        val s = strip
        val r = repo ?: return
        val now = System.currentTimeMillis()
        s.setData(
            keepStripData(StripData(
                segments = snap?.segments ?: emptyList(),
                marks = snap?.marks ?: emptyList(),
                sessions = snap?.sessions ?: emptyList(),
                trips = snap?.trips ?: emptyList(),
                states = snap?.states ?: emptyList(),
                reaped = snap?.reaped ?: emptyList(),
                road = snap?.road ?: emptyList(),
                live = snap?.live ?: emptyList(),
                now = now,
                minMs = r.minMs.coerceAtMost(now),
                maxMs = now,
                tzId = snap?.tzId ?: r.timeZone.id,
                momentTimes = filteredMomentTimes(snap),
            ))
        )
    }

    private fun keepStripData(d: StripData): StripData {
        lastStripData = d
        // A card raised before its cause changed (indexed, saved, card re-inserted) is re-read from the new data.
        if (seekGapAt != UNSET) main.post { refreshSeekGap() }
        return d
    }

    private fun refreshSeekGap() {
        val at = seekGapAt
        if (at == UNSET || gapText == null) return
        val d = cardData() ?: return
        val m = runCatching { StripModel.build(d) }.getOrNull() ?: return
        // The sliver the card named is analysed now: the tap was on it (within its touch slop), so land on it.
        val named = seekGapSliver?.let { id -> d.segments.firstOrNull { it.id == id } }?.takeIf { !(liveFollow && it.id == failedSegId) }
        if (named != null && named.available && named.end != null && named.end > named.start && (at < named.start || at >= named.end)) {
            // While Play waits there it plays from the clip's start (no-op when the player's follow already did).
            val following = liveFollow
            hideGapHint()
            if (following) player?.playFrom(named.start) else player?.seekTo(named.start, true)
            return
        }
        // Waiting past a clip that failed: its footage under the card is not what Play waits for.
        val coversFailed = liveFollow && failedSegId != null &&
            d.segments.any { it.id == failedSegId && it.end != null && at >= it.start && at < it.end }
        if (!coversFailed && indexOfInterval(m.footStart, m.footEnd, at) >= 0 && d.segments.none { it.available && (it.end == null || it.end <= it.start) && at >= it.start && at < it.start + sliverSlopMs() }) {
            // Footage there now: drop the card and land on it, playing when Play waits there.
            val following = liveFollow
            hideGapHint()
            if (following) player?.playFrom(at) else player?.seekTo(at, true)
            return
        }
        gapText = seekGapText(d, m, at)
        syncGapBox()
        seekGapLive = m.liveSince != Long.MIN_VALUE && at >= m.liveSince
        // The recording stopped with nothing saved after the held moment (nor still being analysed): stop waiting.
        if (liveFollow && m.liveSince == Long.MIN_VALUE &&
            d.segments.none { it.available && (it.start >= at - StripModel.SEAM_TOLERANCE_MS || (it.indexing && (it.end == null || it.end <= it.start))) }
        ) {
            liveFollow = false
            player?.pause()
        }
    }

    private fun filteredMomentTimes(snap: TimelineRepository.Snapshot?): List<Long> {
        val segs = snap?.segments ?: return emptyList()
        return segs.asSequence()
            .filter { MomentText.isMoment(it.type) && passesFilter(it) }
            .map { it.start }
            .sorted()
            .toList()
    }

    private fun applyFilterToStrip() {
        val s = strip
        when (filterKey) {
            MomentText.FILTER_PEOPLE -> s.setFilter(setOf("person"), false)
            MomentText.FILTER_VEHICLES -> s.setFilter(setOf("vehicle", "bike"), false)
            MomentText.FILTER_ALERTS -> s.setFilter(null, true)
            else -> s.setFilter(null, false)
        }
    }

    private val repoListener = object : TimelineRepository.Listener {
        override fun onTimelineData(snapshot: TimelineRepository.Snapshot) {
            indexSnapshot(snapshot)
            player?.setLive(snapshot.live.isNotEmpty())
            player?.setLoadedSpans(loadedSpans(snapshot))
            player?.setSegments(snapshot.segments)
            follower?.setSegments(snapshot.segments)
            if (dashcamView) {
                dashcamCheckedAt = 0L
                recheckDashcamView()
            }
            player?.setQuietHints(snapshot.marks, snapshot.road)
            pushStripData(snapshot)
            rebuildMoments()
            if (positionMs > 0L) prefetchSpecsAround(positionMs)
            maybeAutoPosition(snapshot)
            maybeAimPendingDay(snapshot)
            updateEmptyState()
            sendDays()
        }

        override fun onTimelineState(state: TimelineRepository.LoadState) {
            ui.set("load", state.name)
            updateEmptyState()
        }

        override fun onTimelineDays() {
            sendDays()
        }
    }

    private fun indexSnapshot(snap: TimelineRepository.Snapshot) {
        marks = snap.marks
        road = snap.road
        maxMarkSpan = snap.marks.maxOfOrNull { (it.t1 - it.t0).coerceIn(0L, MAX_MARK_SPAN_MS) } ?: 0L
        markKinds = snap.marks.groupBy({ it.rec }, { it.kind }).mapValues { it.value.toSet() }
        val known = TimeZone.getTimeZone(snap.tzId)
        if (known.id == snap.tzId && timeFormat?.timeZone?.id != known.id) {
            timeFormat = newTimeFormat(ctx, known)
        }
    }

    private fun maybeAutoPosition(snap: TimelineRepository.Snapshot) {
        if (!autoPositionPending) return
        val r = repo ?: return
        val now = System.currentTimeMillis()
        val today = r.dayStartOf(now)
        if (today !in snap.loadedDays) return
        autoPositionPending = false
        val tomorrow = r.nextDayStart(today)
        val todays = snap.segments.filter { it.start in today until tomorrow }
        val momentStarts = todays.filter { MomentText.isMoment(it.type) }.map { it.start }.sortedDescending()
        val latest = todays.filter { it.available && it.end != null }.maxByOrNull { it.end ?: 0L }
        val t = TimelineNav.autoPosition(momentStarts, latest?.start, latest?.end, now)
        if (t != positionMs) jump(t, false)
    }

    private fun updateEmptyState() {
        val r = repo ?: return
        val wall = if (positionMs > 0L) positionMs else System.currentTimeMillis()
        val day = r.dayStartOf(wall)
        val next = r.nextDayStart(day)
        val hasClips = r.currentSnapshot?.segments?.any { s -> s.start < next && (s.end ?: (s.start + 1000L)) > day } == true
        ui.set("empty", if (r.isDayLoaded(day) && !hasClips) getString(R.string.timeline_empty_day, dayLabel(day)) else null)
    }

    private fun passesFilter(seg: TlSegment): Boolean {
        if (filterKey == MomentText.FILTER_ALL) return true
        val actors = MomentText.actorKinds(seg.classes, seg.counts, markKinds[seg.id] ?: emptySet())
        return MomentText.matchesFilter(filterKey, actors, seg.peakSeverity)
    }

    private fun rebuildMoments() {
        val r = repo ?: return
        val wall = if (positionMs > 0L) positionMs else System.currentTimeMillis()
        val day = r.dayStartOf(wall)
        val next = r.nextDayStart(day)
        moments = r.currentSnapshot?.segments.orEmpty()
            .filter { MomentText.isMoment(it.type) && it.start >= day && it.start < next && passesFilter(it) }
            .sortedByDescending { it.start }
        currentMomentId = MomentText.currentId(moments, wall, currentSeg?.id)
        ui.set("moment", currentMomentId)
        ui.set("moments", moments.map(::toRow))
    }

    private fun updateCurrentMoment(wallMs: Long) {
        if (wallMs <= 0L) return
        val playingId = currentSeg?.id
        // Same list and clip, and no moment starts or ends since the last check: the answer stands.
        if (moments === momentKeyList && playingId == momentKeySeg && wallMs >= momentFrom && wallMs < momentTo) return
        momentKeyList = moments
        momentKeySeg = playingId
        var from = Long.MIN_VALUE
        var to = Long.MAX_VALUE
        if (playingId == null || moments.none { it.id == playingId }) {
            for (m in moments) {
                val end = m.end ?: continue
                if (m.start <= wallMs) from = maxOf(from, m.start) else to = minOf(to, m.start)
                if (end <= wallMs) from = maxOf(from, end) else to = minOf(to, end)
            }
        }
        momentFrom = from
        momentTo = to
        val id = MomentText.currentId(moments, wallMs, playingId)
        if (id == currentMomentId) return
        currentMomentId = id
        ui.set("moment", id)
    }

    private fun toRow(seg: TlSegment): Map<String, Any?> {
        val keys = MomentText.kindKeys(seg.type, seg.classes, seg.counts, markKinds[seg.id] ?: emptySet())
        val cam = MomentLabels.camera(ctx, MomentText.firstCamera(seg.cameras))
        val duration = MomentText.durationLabel(seg.end?.let { it - seg.start })
        return mapOf(
            "id" to seg.id,
            "start" to seg.start.toDouble(),
            "thumb" to seg.thumbUrl,
            "time" to formatTime(seg.start),
            "kind" to MomentLabels.kind(ctx, keys),
            "detail" to MomentLabels.join(ctx, MomentText.subtitleParts(cam, seg.place, duration)),
            "severity" to seg.peakSeverity?.uppercase(Locale.ROOT),
        )
    }

    private fun scheduleControlsHide() {
        main.removeCallbacks(hideControls)
        if (!playing || scrubbing || menuOpen || touchExploration()) return
        main.postDelayed(hideControls, CONTROLS_HIDE_MS)
    }

    private fun setControlsVisible(show: Boolean) {
        controlsShown = show
        ui.set("controls", show)
    }

    private fun touchExploration(): Boolean {
        val am = ctx.getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager
        return am?.isTouchExplorationEnabled == true
    }

    /** The view already switched; it reports the camera now shown (ALL after a second tap). */
    private fun onCameraTapped(q: ZoomableVideoView.Quadrant) {
        camera = q
        main.removeCallbacks(fadeLabelsIn)
        labels.animate().cancel()
        labels.alpha = 0f
        main.postDelayed(fadeLabelsIn, if (reducedMotion) 0L else CAMERA_SETTLE_MS)
    }

    private fun updateObjectChip(wallMs: Long) {
        val mark = markAt(wallMs)
        val road = if (mark == null) roadAt(wallMs) else null
        // The same mark (or road event) as the last update: the chip already says it.
        if (chipKnown && mark === chipMark && road === chipRoad) return
        chipKnown = true
        chipMark = mark
        chipRoad = road
        ui.set("chip", when {
            mark != null -> {
                val kind = MomentLabels.label(ctx, mark.kind)
                val conf = mark.conf?.let { if (it > 1.0) it / 100.0 else it }?.coerceIn(0.0, 1.0)
                mapOf(
                    "kind" to mark.kind,
                    "text" to if (conf == null) kind else getString(R.string.timeline_gap_fmt, kind, percentFormat.format(conf)),
                )
            }
            road != null -> mapOf("kind" to "road_${road.kind}", "text" to roadLabel(road.kind))
            else -> null
        })
    }

    private fun roadLabel(kind: String): String = when (kind) {
        "pothole" -> getString(R.string.timeline_road_pothole)
        "breaker" -> getString(R.string.timeline_road_breaker)
        "rough" -> getString(R.string.timeline_road_rough)
        else -> kind
    }

    private fun markAt(wallMs: Long): TlMark? {
        val list = marks
        if (list.isEmpty()) return null
        var lo = 0
        var hi = list.size - 1
        var idx = -1
        while (lo <= hi) {
            val mid = (lo + hi) ushr 1
            if (list[mid].t0 <= wallMs + MARK_SLACK_MS) {
                idx = mid
                lo = mid + 1
            } else {
                hi = mid - 1
            }
        }
        var best: TlMark? = null
        var i = idx
        while (i >= 0 && list[i].t0 >= wallMs - maxMarkSpan - MARK_SLACK_MS) {
            val m = list[i]
            if (m.t1 + MARK_SLACK_MS >= wallMs) {
                val b = best
                if (b == null || (m.alert && !b.alert) || (m.alert == b.alert && (m.conf ?: 0.0) > (b.conf ?: 0.0))) {
                    best = m
                }
            }
            i--
        }
        return best
    }

    private fun roadAt(wallMs: Long): TlRoad? =
        road.firstOrNull { kotlin.math.abs(it.t - wallMs) <= ROAD_CHIP_MS }

    private fun reportDay(wallMs: Long) {
        val r = repo ?: return
        if (wallMs <= 0L) return
        // Still inside the reported day (same zone): no calendar work on the position path.
        if (lastDayReported != UNSET && wallMs >= lastDayReported && wallMs < lastDayEnd && r.timeZone === lastDayTz) return
        val day = r.dayStartOf(wallMs)
        lastDayTz = r.timeZone
        lastDayEnd = r.nextDayStart(day)
        if (day == lastDayReported) return
        lastDayReported = day
        sendDay(day)
        rebuildMoments()
        updateEmptyState()
    }

    private fun newTimeFormat(ctx: Context, tz: TimeZone): SimpleDateFormat {
        val locale = Locale.getDefault()
        val skeleton = if (DateFormat.is24HourFormat(ctx)) "Hm" else "hm"
        return SimpleDateFormat(DateFormat.getBestDateTimePattern(locale, skeleton), locale).apply { timeZone = tz }
    }

    private fun formatTime(ms: Long): String = timeFormat?.format(Date(ms)) ?: ""

    private fun dayLabel(dayStart: Long): String {
        val locale = Locale.getDefault()
        val fmt = SimpleDateFormat(DateFormat.getBestDateTimePattern(locale, "EEEdMMM"), locale)
        fmt.timeZone = repo?.timeZone ?: TimeZone.getDefault()
        return fmt.format(Date(dayStart + HOUR_MS * 12))
    }

    private fun durationText(ms: Long): String {
        val totalMin = ms / MINUTE_MS
        return when {
            totalMin >= 60 -> getString(R.string.timeline_duration_hm, (totalMin / 60).toInt(), (totalMin % 60).toInt())
            totalMin >= 1 -> getString(R.string.timeline_duration_m, totalMin.toInt())
            else -> getString(R.string.timeline_duration_s, (ms / 1000L).coerceAtLeast(1L).toInt())
        }
    }

    private fun cameraName(q: ZoomableVideoView.Quadrant): String? = when (q) {
        ZoomableVideoView.Quadrant.FRONT -> getString(R.string.timeline_cam_front)
        ZoomableVideoView.Quadrant.RIGHT -> getString(R.string.timeline_cam_right)
        ZoomableVideoView.Quadrant.REAR -> getString(R.string.timeline_cam_rear)
        ZoomableVideoView.Quadrant.LEFT -> getString(R.string.timeline_cam_left)
        ZoomableVideoView.Quadrant.ALL -> null
    }

    private fun isOemFamily(family: String?): Boolean =
        family?.lowercase(Locale.ROOT)?.contains("oem") == true

    private fun isReducedMotion(): Boolean = runCatching {
        Settings.Global.getFloat(ctx.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    }.getOrDefault(false)

    private fun downloadSegmentForShare(seg: TlSegment): File? {
        val dir = File(ctx.cacheDir, "timeline-share")
        if (!dir.isDirectory && !dir.mkdirs()) return null
        val safeId = seg.id.replace(Regex("[^a-f0-9]"), "")
        if (safeId.isEmpty()) return null
        val target = File(dir, "$safeId.mp4")
        if (seg.sizeBytes > 0L && target.isFile && target.length() == seg.sizeBytes) return target
        dir.listFiles()?.forEach { if (it != target) it.delete() }
        target.delete()
        val partial = File(dir, "${target.name}.part")
        partial.delete()
        var conn: java.net.HttpURLConnection? = null
        return try {
            conn = DaemonHttpClient.open(
                "/video/id/${URLEncoder.encode(seg.id, "UTF-8")}",
                "GET",
                connectTimeoutMs = 3_000,
                readTimeoutMs = 300_000,
            )
            if (conn.responseCode !in 200..299) return null
            conn.inputStream.use { input ->
                partial.outputStream().buffered().use { output ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        output.write(buf, 0, n)
                    }
                }
            }
            val expected = conn.contentLengthLong
            if (expected > 0L && partial.length() != expected) return null
            if (!partial.renameTo(target)) {
                target.delete()
                if (!partial.renameTo(target)) return null
            }
            target
        } catch (_: Throwable) {
            null
        } finally {
            partial.delete()
            conn?.disconnect()
        }
    }

    private companion object {
        val SHARE = Executors.newSingleThreadExecutor { r -> Thread(r, "TimelineShare").apply { isDaemon = true } }
        val SPEEDS = setOf(1, 2, 4, 8)
        const val PREFER_UNSET = "\u0000unset"
        const val DASHCAM_CHECK_MS = 1_000L
        const val COMPOSITE_HOLD_MS = 4_000L
        const val PLAYER_PREFS = "video_player_prefs"
        const val PLAYER_PREF_MUTED = "muted"
        const val TYPE_OEM = "oemDashcam"
        const val GAP_VIDEO_ALPHA = 0.28f
        const val UNSET = -1L
        const val MINUTE_MS = 60_000L
        const val HOUR_MS = 60L * MINUTE_MS
        const val DEFAULT_SPAN_MS = 6L * HOUR_MS
        const val MIN_SPAN_MS = 2L * MINUTE_MS
        const val MAX_SPAN_MS = 24L * HOUR_MS
        const val END_SPAN_FACTOR = 2.2
        const val AUTO_FALLBACK_MS = 60_000L
        const val CONTROLS_HIDE_MS = 5_000L
        const val GAP_FLASH_MS = 2_500L
        const val BUFFERING_DELAY_MS = 300L
        const val ERROR_TOAST_GAP_MS = 4_000L
        const val GAP_SLACK_MS = 1_500L
        const val GAP_STALE_MS = 10_000L
        const val FADE_MS = 200L
        const val CAMERA_SETTLE_MS = 350L
        const val MARK_SLACK_MS = 300L
        const val MAX_MARK_SPAN_MS = 10L * MINUTE_MS
        const val ROAD_CHIP_MS = 2_000L
        const val SPEC_PREFETCH_BACK_MS = 60_000L
        const val SPEC_PREFETCH_COUNT = 6
    }
}
