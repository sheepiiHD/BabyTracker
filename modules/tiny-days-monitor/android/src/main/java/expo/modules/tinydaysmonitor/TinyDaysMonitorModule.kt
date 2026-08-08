package expo.modules.tinydaysmonitor

import android.Manifest
import android.content.pm.PackageManager
import android.media.MediaPlayer
import android.net.Uri
import android.view.WindowManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class TinyDaysMonitorModule : Module(), SoundCaptureEngine.Listener {
  private var captureEngine: SoundCaptureEngine? = null
  private var mediaPlayer: MediaPlayer? = null
  private var playbackFile: File? = null

  override fun definition() = ModuleDefinition {
    Name("TinyDaysMonitor")

    Events("onMonitorState", "onSoundClip", "onMonitorError", "onPlaybackError", "onPlaybackFinished")

    AsyncFunction("startMonitoring") { options: Map<String, Any?> ->
      val context = requireNotNull(appContext.reactContext) { "React context is unavailable." }
      if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
        throw SecurityException("Microphone permission is required.")
      }

      stopCapture()
      purgeStaleClips()
      setKeepScreenOn(true)
      val config = SoundCaptureConfig.from(options)
      captureEngine = SoundCaptureEngine(context, config, this).also { it.start() }
    }

    AsyncFunction("stopMonitoring") { sessionId: String ->
      stopCapture(sessionId)
      Unit
    }

    AsyncFunction("stopAllMonitoring") {
      stopCapture()
      Unit
    }

    AsyncFunction("purgeTemporaryFiles") {
      check(captureEngine?.isRunning() != true) { "Stop monitoring before clearing temporary files." }
      stopPlayer()
      purgeStaleClips()
    }

    Function("isMonitoring") {
      captureEngine?.isRunning() == true
    }

    AsyncFunction("readClipBytes") { fileUri: String ->
      val file = fileFromUri(fileUri)
      require(file.exists()) { "Monitor clip no longer exists." }
      require(file.length() <= MAX_CLIP_BYTES) { "Monitor clip exceeds the size limit." }
      file.readBytes()
    }

    AsyncFunction("deleteClip") { fileUri: String ->
      val file = fileFromUri(fileUri)
      if (file.exists() && !file.delete()) {
        throw IllegalStateException("Could not remove the temporary monitor clip.")
      }
    }

    AsyncFunction("playClip") { bytes: ByteArray ->
      require(bytes.isNotEmpty()) { "The monitor clip is empty." }
      require(bytes.size <= MAX_CLIP_BYTES) { "Monitor clip exceeds the size limit." }
      val context = requireNotNull(appContext.reactContext) { "React context is unavailable." }
      stopPlayer()
      val file = File(context.cacheDir, "monitor-playback.m4a")
      file.writeBytes(bytes)
      playbackFile = file
      val player = MediaPlayer()
      mediaPlayer = player
      try {
        player.setDataSource(context, Uri.fromFile(file))
        player.setOnCompletionListener {
          if (mediaPlayer === player) {
            stopPlayer()
            sendEvent("onPlaybackFinished", emptyMap<String, Any?>())
          }
        }
        player.setOnErrorListener { _, what, extra ->
          if (mediaPlayer === player) {
            stopPlayer()
            sendEvent("onPlaybackError", mapOf("message" to "Audio playback failed ($what/$extra)."))
          }
          true
        }
        player.prepare()
        player.start()
      } catch (error: Throwable) {
        stopPlayer()
        throw error
      }
    }

    AsyncFunction("stopPlayback") {
      stopPlayer()
    }

    OnDestroy {
      runCatching { stopCapture() }
      captureEngine = null
      stopPlayer()
      setKeepScreenOn(false)
    }
  }

  override fun onStateChanged(sessionId: String, state: String, levelDb: Double?) {
    if (state == "stopped") setKeepScreenOn(false)
    sendEvent("onMonitorState", mapOf("sessionId" to sessionId, "state" to state, "levelDb" to levelDb))
  }

  override fun onClipReady(clip: CapturedClip) {
    sendEvent(
      "onSoundClip",
      mapOf(
        "sessionId" to clip.sessionId,
        "eventId" to clip.eventId,
        "fileUri" to Uri.fromFile(clip.file).toString(),
        "durationMs" to clip.durationMs,
        "byteLength" to clip.file.length().toInt(),
        "detectedAtMs" to clip.detectedAtMs,
        "peakDb" to clip.peakDb,
      ),
    )
  }

  override fun onError(sessionId: String, error: Throwable) {
    setKeepScreenOn(false)
    sendEvent(
      "onMonitorError",
      mapOf("sessionId" to sessionId, "message" to (error.message ?: "Sound monitoring failed.")),
    )
  }

  private fun stopCapture(expectedSessionId: String? = null): Boolean {
    val engine = captureEngine
    if (expectedSessionId != null && engine?.sessionId != expectedSessionId) return false
    if (engine == null) {
      setKeepScreenOn(false)
      return false
    }
    var stopped = false
    try {
      engine.stop()
      stopped = true
    } finally {
      if (stopped) {
        if (captureEngine === engine) captureEngine = null
        setKeepScreenOn(false)
      }
    }
    return true
  }

  private fun stopPlayer() {
    val player = mediaPlayer
    mediaPlayer = null
    player?.let {
      runCatching { if (it.isPlaying) it.stop() }
      runCatching { it.release() }
    }
    playbackFile?.delete()
    playbackFile = null
  }

  private fun purgeStaleClips() {
    val context = requireNotNull(appContext.reactContext) { "React context is unavailable." }
    File(context.cacheDir, "tiny-days-monitor").listFiles()?.forEach { file ->
      if (file.isFile) file.delete()
    }
    File(context.cacheDir, "monitor-playback.m4a").delete()
  }

  private fun setKeepScreenOn(enabled: Boolean) {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      if (enabled) {
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      } else {
        activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }
    }
  }

  private fun fileFromUri(fileUri: String): File {
    val context = requireNotNull(appContext.reactContext) { "React context is unavailable." }
    val file = File(requireNotNull(Uri.parse(fileUri).path) { "Invalid monitor clip URI." })
    val clipsDirectory = File(context.cacheDir, "tiny-days-monitor").canonicalFile
    val canonicalFile = file.canonicalFile
    require(canonicalFile.parentFile == clipsDirectory) { "Monitor clip path is outside the cache directory." }
    return canonicalFile
  }

  companion object {
    private const val MAX_CLIP_BYTES = 256 * 1024L
  }
}
