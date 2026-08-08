package expo.modules.tinydaysmonitor

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.SystemClock
import java.io.File
import java.nio.ByteOrder

object AacClipEncoder {
  private const val MIME_TYPE = MediaFormat.MIMETYPE_AUDIO_AAC
  private const val BIT_RATE = 32_000
  private const val TIMEOUT_US = 10_000L

  fun encode(
    samples: ShortArray,
    sampleRate: Int,
    outputFile: File,
    shouldContinue: () -> Boolean = { true },
  ) {
    outputFile.parentFile?.mkdirs()
    if (outputFile.exists()) outputFile.delete()

    val format = MediaFormat.createAudioFormat(MIME_TYPE, sampleRate, 1).apply {
      setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
      setInteger(MediaFormat.KEY_BIT_RATE, BIT_RATE)
      setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16_384)
    }
    val codec = MediaCodec.createEncoderByType(MIME_TYPE)
    val muxer = MediaMuxer(outputFile.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    val info = MediaCodec.BufferInfo()
    var muxerStarted = false
    var trackIndex = -1
    var sampleOffset = 0
    var submittedSamples = 0L
    var inputEnded = false
    var outputEnded = false
    val deadlineMs = SystemClock.elapsedRealtime() + 15_000

    try {
      codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
      codec.start()

      while (!outputEnded) {
        check(shouldContinue()) { "AAC encoding was cancelled." }
        check(SystemClock.elapsedRealtime() < deadlineMs) { "AAC encoding timed out." }
        if (!inputEnded) {
          val inputIndex = codec.dequeueInputBuffer(TIMEOUT_US)
          if (inputIndex >= 0) {
            val inputBuffer = requireNotNull(codec.getInputBuffer(inputIndex)).apply {
              clear()
              order(ByteOrder.LITTLE_ENDIAN)
            }
            val availableSamples = inputBuffer.remaining() / 2
            val sampleCount = minOf(availableSamples, samples.size - sampleOffset)
            if (sampleCount > 0) {
              for (index in 0 until sampleCount) inputBuffer.putShort(samples[sampleOffset + index])
              val presentationTimeUs = submittedSamples * 1_000_000L / sampleRate
              codec.queueInputBuffer(inputIndex, 0, sampleCount * 2, presentationTimeUs, 0)
              sampleOffset += sampleCount
              submittedSamples += sampleCount
            } else {
              val presentationTimeUs = submittedSamples * 1_000_000L / sampleRate
              codec.queueInputBuffer(inputIndex, 0, 0, presentationTimeUs, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              inputEnded = true
            }
          }
        }

        when (val outputIndex = codec.dequeueOutputBuffer(info, TIMEOUT_US)) {
          MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
            check(!muxerStarted) { "AAC output format changed more than once." }
            trackIndex = muxer.addTrack(codec.outputFormat)
            muxer.start()
            muxerStarted = true
          }
          MediaCodec.INFO_TRY_AGAIN_LATER -> Unit
          else -> if (outputIndex >= 0) {
            val outputBuffer = requireNotNull(codec.getOutputBuffer(outputIndex))
            if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) info.size = 0
            if (info.size > 0) {
              check(muxerStarted) { "AAC muxer was not started." }
              outputBuffer.position(info.offset)
              outputBuffer.limit(info.offset + info.size)
              muxer.writeSampleData(trackIndex, outputBuffer, info)
            }
            outputEnded = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
            codec.releaseOutputBuffer(outputIndex, false)
          }
        }
      }
    } catch (error: Throwable) {
      outputFile.delete()
      throw error
    } finally {
      runCatching { codec.stop() }
      codec.release()
      if (muxerStarted) runCatching { muxer.stop() }
      muxer.release()
    }
  }
}
