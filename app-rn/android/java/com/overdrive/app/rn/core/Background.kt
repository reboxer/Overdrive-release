package com.overdrive.app.rn.core

import com.facebook.react.bridge.Promise
import java.util.concurrent.Executor
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

/** For slow work that nothing else has to wait for, such as reads. What must stay in order gets a queue: [inOrder]. */
internal val background: ExecutorService = Executors.newCachedThreadPool { r -> daemon(r, "OverDriveRn") }

/** A queue that runs one job after another, such as writes of the same settings. Its thread ends when idle. */
internal fun inOrder(name: String, priority: Int = Thread.NORM_PRIORITY): ExecutorService =
    ThreadPoolExecutor(1, 1, 30, TimeUnit.SECONDS, LinkedBlockingQueue()) { r -> daemon(r, name, priority) }
        .apply { allowCoreThreadTimeOut(true) }

/** Answers [promise] with what [job] returns; if it throws, rejects with [code]. */
internal fun Executor.answer(promise: Promise, code: String, job: () -> Any?) =
    execute { runCatching(job).onSuccess(promise::resolve).onFailure { promise.reject(code, it) } }

private fun daemon(work: Runnable, name: String, priority: Int = Thread.NORM_PRIORITY) =
    Thread(work, name).apply {
        isDaemon = true
        this.priority = priority
    }
