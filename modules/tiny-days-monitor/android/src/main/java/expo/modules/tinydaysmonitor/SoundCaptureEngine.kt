package expo.modules.tinydaysmonitor

import android.content.Context
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Process
import java.io.File
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

data class SoundCaptureConfig(
  val sessionId: String,
  val thresholdDb: Double,
  val adaptiveMarginDb: Double,
  val minimumSoundMs: Int,
  val preRollMs: Int,
  val postRollMs: Int,
  val cooldownMs: Int,
) {
  companion object {
    fun from(options: Map<String, Any?>) = SoundCaptureConfig(
      sessionId = (options["sessionId"] as? String)?.takeIf { it.isNotBlank() }
        ?: throw IllegalArgumentException("A station session ID is required."),
      thresholdDb = (options["thresholdDb"] as? Number)?.toDouble()?.coerceIn(-80.0, -5.0) ?: -35.0,
      adaptiveMarginDb = (options["adaptiveMarginDb"] as? Number)?.toDouble()?.coerceIn(3.0, 30.0) ?: 12.0,
      minimumSoundMs = (options["minimumSoundMs"] as? Number)?.toInt()?.coerceIn(250, 5_000) ?: 1_000,
      preRollMs = (options["preRollMs"] as? Number)?.toInt()?.coerceIn(0, 8_000) ?: 4_000,
      postRollMs = (options["postRollMs"] as? Number)?.toInt()?.coerceIn(1_000, 15_000) ?: 8_000,
      cooldownMs = (options["cooldownMs"] as? Number)?.toInt()?.coerceIn(5_000, 300_000) ?: 30_000,
    )
  }
}

data class CapturedClip(
  val sessionId: String,
  val eventId: String,
  val file: File,
  val durationMs: Int,
  val detectedAtMs: Long,
  val peakDb: Double,
)

class SoundCaptureEngine(
  private val context: Context,
  private val config: SoundCaptureConfig,
  private val listener: Listener,
) {
  interface Listener {
    fun onStateChanged(sessionId: String, state: String, levelDb: Double?)
    fun onClipReady(clip: CapturedClip)
    fun onError(sessionId: String, error: Throwable)
  }

  private val running = AtomicBoolean(false)
  private var captureThread: Thread? = null
  private var audioRecord: AudioRecord? = null

  val sessionId: String
    get() = config.sessionId

  fun start() {
    if (!running.compareAndSet(false, true)) return
    captureThread = thread(name = "TinyDaysSoundCapture", start = true) { captureLoop() }
  }

  fun stop() {
    running.set(false)
    audioRecord?.runCatching { stop() }
    val worker = captureThread
    if (worker != null && worker !== Thread.currentThread()) {
      worker.join(2_500)
      if (worker.isAlive) {
        worker.interrupt()
        worker.join(500)
      }
      check(!worker.isAlive) { "The sound capture thread did not stop cleanly." }
    }
    captureThread = null
  }

  fun isRunning() = running.get()

  private fun captureLoop() {
    var recorder: AudioRecord? = null

    try {
      Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
      val minimumBufferBytes = AudioRecord.getMinBufferSize(SAMPLE_RATE, CHANNEL_CONFIG, AUDIO_FORMAT)
      check(minimumBufferBytes > 0) { "This device does not support the monitor audio format." }
      val bufferBytes = max(minimumBufferBytes, FRAME_SAMPLES * 2 * 4)
      val activeRecorder = AudioRecord(
        MediaRecorder.AudioSource.MIC,
        SAMPLE_RATE,
        CHANNEL_CONFIG,
        AUDIO_FORMAT,
        bufferBytes,
      )
      recorder = activeRecorder
      audioRecord = activeRecorder
      check(activeRecorder.state == AudioRecord.STATE_INITIALIZED) { "Could not initialize the microphone." }
      val frame = ShortArray(FRAME_SAMPLES)
      val ring = ShortRingBuffer(samplesForMs(config.preRollMs))
      var noiseFloorDb = -60.0
      var calibrationFrames = 0
      val calibrationUntilMs = System.currentTimeMillis() + 1_500
      var aboveThresholdMs = 0.0
      var cooldownUntil = 0L
      var peakDb = -160.0
      var collection: ShortArray? = null
      var collectedSamples = 0
      var detectedAtMs = 0L
      var eventId = ""
      var lastLevelEventAt = 0L

      activeRecorder.startRecording()
      listener.onStateChanged(config.sessionId, "monitoring", null)

      while (running.get()) {
        val read = activeRecorder.read(frame, 0, frame.size, AudioRecord.READ_BLOCKING)
        if (read == 0) continue
        check(read > 0) { "Microphone read failed ($read)." }
        val now = System.currentTimeMillis()
        val levelDb = calculateDb(frame, read)
        peakDb = max(peakDb, levelDb)
        ring.write(frame, read)

        if (now - lastLevelEventAt >= 200) {
          listener.onStateChanged(config.sessionId, if (collection == null) "monitoring" else "capturing", levelDb)
          lastLevelEventAt = now
        }

        val activeCollection = collection
        if (activeCollection != null) {
          val copyCount = min(read, activeCollection.size - collectedSamples)
          if (copyCount > 0) {
            System.arraycopy(frame, 0, activeCollection, collectedSamples, copyCount)
            collectedSamples += copyCount
          }
          if (collectedSamples >= activeCollection.size) {
            listener.onStateChanged(config.sessionId, "encoding", levelDb)
            val clipFile = clipsDirectory().resolve("$eventId.m4a")
            AacClipEncoder.encode(activeCollection, SAMPLE_RATE, clipFile) { running.get() }
            if (!running.get()) {
              clipFile.delete()
              break
            }
            val durationMs = activeCollection.size * 1_000 / SAMPLE_RATE
            listener.onClipReady(CapturedClip(config.sessionId, eventId, clipFile, durationMs, detectedAtMs, peakDb))
            collection = null
            collectedSamples = 0
            aboveThresholdMs = 0.0
            peakDb = -160.0
            cooldownUntil = now + config.cooldownMs
            listener.onStateChanged(config.sessionId, "monitoring", levelDb)
          }
          continue
        }

        val isCalibrating = now < calibrationUntilMs
        if (isCalibrating) {
          noiseFloorDb = if (calibrationFrames == 0) levelDb else noiseFloorDb * 0.9 + levelDb * 0.1
          calibrationFrames += 1
        }

        // During startup, keep the absolute threshold active so an already
        // ongoing cry cannot be learned as silence and suppressed.
        val effectiveThreshold = if (isCalibrating) {
          config.thresholdDb
        } else {
          max(config.thresholdDb, noiseFloorDb + config.adaptiveMarginDb)
        }
        if (levelDb >= effectiveThreshold && now >= cooldownUntil) {
          aboveThresholdMs += read * 1_000.0 / SAMPLE_RATE
          if (aboveThresholdMs >= config.minimumSoundMs) {
            detectedAtMs = now
            eventId = UUID.randomUUID().toString()
            val preRoll = ring.snapshot()
            collection = ShortArray(preRoll.size + samplesForMs(config.postRollMs))
            System.arraycopy(preRoll, 0, collection, 0, preRoll.size)
            collectedSamples = preRoll.size
            peakDb = levelDb
            listener.onStateChanged(config.sessionId, "capturing", levelDb)
          }
        } else {
          aboveThresholdMs = max(0.0, aboveThresholdMs - (read * 2_000.0 / SAMPLE_RATE))
          noiseFloorDb = noiseFloorDb * 0.98 + levelDb * 0.02
        }
      }
    } catch (error: Throwable) {
      if (running.get()) listener.onError(config.sessionId, error)
    } finally {
      running.set(false)
      recorder?.let { activeRecorder ->
        runCatching {
          if (activeRecorder.recordingState == AudioRecord.RECORDSTATE_RECORDING) activeRecorder.stop()
        }
        runCatching { activeRecorder.release() }
      }
      audioRecord = null
      listener.onStateChanged(config.sessionId, "stopped", null)
    }
  }

  private fun clipsDirectory(): File = File(context.cacheDir, "tiny-days-monitor").apply { mkdirs() }

  private fun samplesForMs(milliseconds: Int) = SAMPLE_RATE * milliseconds / 1_000

  private fun calculateDb(samples: ShortArray, count: Int): Double {
    var sumSquares = 0.0
    for (index in 0 until count) {
      val sample = samples[index].toDouble()
      sumSquares += sample * sample
    }
    val rms = sqrt(sumSquares / count.coerceAtLeast(1))
    return if (rms <= 0.0) -160.0 else (20.0 * log10(rms / Short.MAX_VALUE)).coerceAtLeast(-160.0)
  }

  companion object {
    const val SAMPLE_RATE = 16_000
    private const val CHANNEL_CONFIG = AudioFormat.CHANNEL_IN_MONO
    private const val AUDIO_FORMAT = AudioFormat.ENCODING_PCM_16BIT
    private const val FRAME_SAMPLES = 640
  }
}

private class ShortRingBuffer(capacity: Int) {
  private val values = ShortArray(capacity.coerceAtLeast(1))
  private var nextIndex = 0
  private var size = 0

  fun write(input: ShortArray, count: Int) {
    for (index in 0 until count) {
      values[nextIndex] = input[index]
      nextIndex = (nextIndex + 1) % values.size
      if (size < values.size) size += 1
    }
  }

  fun snapshot(): ShortArray {
    val result = ShortArray(size)
    val start = if (size == values.size) nextIndex else 0
    for (index in 0 until size) {
      result[index] = values[(start + index) % values.size]
    }
    return result
  }
}
