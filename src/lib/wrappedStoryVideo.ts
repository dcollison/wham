import {
  STORY_ANIMATION_SETTLE_MS,
  STORY_VIDEO_DURATION_MS,
  STORY_VIDEO_FPS,
  clamp01
} from './wrappedAnimation';
import {
  GeneratedStoryAsset,
  STORY_CARD_HEIGHT,
  STORY_CARD_WIDTH,
  WrappedStoryCardModel,
  renderWrappedStoryFrame,
  waitForStoryFonts
} from './wrappedStoryCard';

/**
 * MP4 H.264 candidates ordered for 1080×1920 @ 30fps (requires H.264 Level 4.0 / 0x28),
 * falling back to generic MP4 H.264 strings for Safari / mobile encoders that negotiate level automatically.
 */
export const MP4_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E028',
  'video/mp4;codecs=avc1.4D4028',
  'video/mp4;codecs=avc1.640028',
  'video/mp4;codecs=avc1',
  'video/mp4;codecs=h264',
  'video/mp4'
] as const;

const VIDEO_BITS_PER_SECOND = 5_000_000;
const AUDIO_BITS_PER_SECOND = 128_000;
const AUDIO_SAMPLE_RATE = 48_000;
const AUDIO_CHANNELS = 2;
const FINAL_FRAME_FLUSH_MS = 120;

interface CanvasCaptureTrack extends MediaStreamTrack {
  requestFrame?: () => void;
}

function requestCanvasTrackFrame(stream: MediaStream): void {
  const track = stream.getVideoTracks()[0] as CanvasCaptureTrack | undefined;
  if (track && typeof track.requestFrame === 'function') {
    try {
      track.requestFrame();
    } catch {
      // Non-fatal: periodic captureStream still samples frames
    }
  }
}

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Story recording aborted', 'AbortError');
  }
  const err = new Error('Story recording aborted');
  err.name = 'AbortError';
  return err;
}

export function isVideoAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { name?: unknown }).name === 'AbortError');
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function createSilentAudioBuffer(durationSeconds: number): AudioBuffer | null {
  const length = Math.max(1, Math.round(durationSeconds * AUDIO_SAMPLE_RATE));
  if (typeof AudioBuffer === 'function') {
    try {
      return new AudioBuffer({
        length,
        numberOfChannels: AUDIO_CHANNELS,
        sampleRate: AUDIO_SAMPLE_RATE
      });
    } catch {
      // Fall through to OfflineAudioContext
    }
  }
  if (typeof OfflineAudioContext === 'function') {
    try {
      const ctx = new OfflineAudioContext(AUDIO_CHANNELS, length, AUDIO_SAMPLE_RATE);
      return ctx.createBuffer(AUDIO_CHANNELS, length, AUDIO_SAMPLE_RATE);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Probes whether the browser exposes WebCodecs `VideoEncoder` + `VideoFrame`
 * (used by Mediabunny to emit non-fragmented fast-start MP4 files compatible with Instagram Stories).
 */
export function supportsWebCodecsVideoEncoding(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    typeof VideoEncoder === 'function' &&
    typeof VideoEncoder.isConfigSupported === 'function' &&
    typeof VideoFrame === 'function'
  );
}

/**
 * Probes whether the browser supports direct in-browser MP4 video recording
 * via MediaRecorder from an HTMLCanvasElement.
 */
export function getSupportedStoryVideoMimeType(): string | null {
  if (typeof window === 'undefined') return null;
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return null;
  }
  if (
    typeof HTMLCanvasElement === 'undefined' ||
    typeof HTMLCanvasElement.prototype.captureStream !== 'function'
  ) {
    return null;
  }

  for (const mime of MP4_MIME_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore probe errors on non-standard implementations
    }
  }
  return null;
}

export function canRecordAnimatedStoryVideo(): boolean {
  return supportsWebCodecsVideoEncoding() || getSupportedStoryVideoMimeType() !== null;
}

export function getVideoFilenameForModel(model: WrappedStoryCardModel): string {
  return model.filename.replace(/\.png$/i, '.mp4');
}

export interface RecordWrappedStoryVideoOptions {
  canvas: HTMLCanvasElement;
  model: WrappedStoryCardModel;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

/**
 * Encodes a spec-compliant, non-fragmented, fast-start (`moov` at front) H.264 MP4
 * with optional silent stereo AAC-LC audio using WebCodecs + Mediabunny.
 * Runs faster-than-realtime so a 20-second story renders in a couple of seconds.
 */
async function encodeWrappedStoryWithMediabunny(
  options: RecordWrappedStoryVideoOptions
): Promise<GeneratedStoryAsset | null> {
  if (!supportsWebCodecsVideoEncoding()) return null;

  const { canvas, model, onProgress, signal } = options;
  if (signal?.aborted) {
    throw createAbortError();
  }

  const {
    AudioBufferSource,
    BufferTarget,
    CanvasSource,
    Mp4OutputFormat,
    Output,
    Quality,
    canEncodeAudio,
    canEncodeVideo
  } = await import('mediabunny');

  if (signal?.aborted) {
    throw createAbortError();
  }

  const videoQuality = new Quality({ bitrate: VIDEO_BITS_PER_SECOND });
  const canEncodeAvc = await canEncodeVideo('avc', {
    width: STORY_CARD_WIDTH,
    height: STORY_CARD_HEIGHT,
    frameRate: STORY_VIDEO_FPS,
    quality: videoQuality
  });
  if (!canEncodeAvc) {
    return null;
  }

  const audioQuality = new Quality({ bitrate: AUDIO_BITS_PER_SECOND });
  let shouldAddSilentAudio = false;
  try {
    shouldAddSilentAudio = await canEncodeAudio('aac', {
      numberOfChannels: AUDIO_CHANNELS,
      sampleRate: AUDIO_SAMPLE_RATE,
      quality: audioQuality
    });
  } catch {
    shouldAddSilentAudio = false;
  }

  const silentChunk = shouldAddSilentAudio ? createSilentAudioBuffer(1) : null;
  if (!silentChunk) {
    shouldAddSilentAudio = false;
  }

  if (signal?.aborted) {
    throw createAbortError();
  }

  canvas.width = STORY_CARD_WIDTH;
  canvas.height = STORY_CARD_HEIGHT;

  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target
  });

  const videoSource = new CanvasSource(canvas, {
    codec: 'avc',
    quality: videoQuality,
    keyFrameInterval: 2
  });
  output.addVideoTrack(videoSource, { frameRate: STORY_VIDEO_FPS });

  const audioSource = shouldAddSilentAudio
    ? new AudioBufferSource({
        codec: 'aac',
        quality: audioQuality
      })
    : null;
  if (audioSource) {
    output.addAudioTrack(audioSource);
  }

  const cancelOutputSafely = async () => {
    try {
      await output.cancel();
    } catch {
      // Ignore cancel cleanup errors
    }
  };

  try {
    await output.start();

    const durationSec = STORY_VIDEO_DURATION_MS / 1000;
    const totalFrames = Math.round(durationSec * STORY_VIDEO_FPS);
    const settleFrame = Math.min(
      totalFrames - 1,
      Math.ceil((STORY_ANIMATION_SETTLE_MS / 1000) * STORY_VIDEO_FPS)
    );
    const frameDurationSec = 1 / STORY_VIDEO_FPS;

    let lastReportedPct = -1;
    const reportProgress = (p: number) => {
      const clamped = clamp01(p);
      const pct = Math.round(clamped * 100);
      if (pct !== lastReportedPct) {
        lastReportedPct = pct;
        onProgress?.(clamped);
      }
    };

    reportProgress(0);

    for (let frame = 0; frame < totalFrames; frame++) {
      if (signal?.aborted) {
        await cancelOutputSafely();
        throw createAbortError();
      }

      if (frame < settleFrame) {
        renderWrappedStoryFrame(canvas, model, frame * (1000 / STORY_VIDEO_FPS));
      } else if (frame === settleFrame) {
        // Paint the final settled resting card once; subsequent linger frames reuse it directly
        renderWrappedStoryFrame(canvas, model, STORY_VIDEO_DURATION_MS);
      }

      await videoSource.add(frame * frameDurationSec, frameDurationSec);

      // Weight progress across animated draw work (0..65%) + linger hold (65..92%)
      const frameProgress =
        frame <= settleFrame
          ? (frame / Math.max(1, settleFrame)) * 0.65
          : 0.65 + ((frame - settleFrame) / Math.max(1, totalFrames - settleFrame)) * 0.27;
      reportProgress(frameProgress);

      if (frame < settleFrame ? frame % 3 === 0 : frame % 30 === 0) {
        await yieldToBrowser();
      }
    }

    videoSource.close();

    if (audioSource && silentChunk) {
      const wholeSeconds = Math.floor(durationSec);
      const remainderSec = durationSec - wholeSeconds;
      for (let sec = 0; sec < wholeSeconds; sec++) {
        if (signal?.aborted) {
          await cancelOutputSafely();
          throw createAbortError();
        }
        await audioSource.add(silentChunk);
      }
      if (remainderSec > 0.01) {
        const tail = createSilentAudioBuffer(remainderSec);
        if (tail) {
          await audioSource.add(tail);
        }
      }
      audioSource.close();
    }

    reportProgress(0.96);

    if (signal?.aborted) {
      await cancelOutputSafely();
      throw createAbortError();
    }

    await output.finalize();

    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new Error('Encoded video was empty.');
    }

    const blob = new Blob([buffer], { type: 'video/mp4' });
    const filename = getVideoFilenameForModel(model);
    const file = new File([blob], filename, { type: 'video/mp4' });
    reportProgress(1);
    return { blob, file };
  } catch (err) {
    await cancelOutputSafely();
    throw err;
  }
}

/**
 * Fallback real-time MediaRecorder capture when WebCodecs VideoEncoder is unavailable.
 */
async function recordWrappedStoryWithMediaRecorder(
  options: RecordWrappedStoryVideoOptions
): Promise<GeneratedStoryAsset> {
  const { canvas, model, onProgress, signal } = options;

  if (signal?.aborted) {
    throw createAbortError();
  }

  const mimeType = getSupportedStoryVideoMimeType();
  if (!mimeType) {
    throw new Error('MP4 video recording is not supported in this browser.');
  }

  canvas.width = STORY_CARD_WIDTH;
  canvas.height = STORY_CARD_HEIGHT;

  // Paint frame 0 before capturing so the stream never opens with a blank/transparent frame
  renderWrappedStoryFrame(canvas, model, 0);
  onProgress?.(0);

  const stream = canvas.captureStream(STORY_VIDEO_FPS);

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: VIDEO_BITS_PER_SECOND
    });
  } catch {
    try {
      recorder = new MediaRecorder(stream, { mimeType });
    } catch (err) {
      stream.getTracks().forEach((track) => track.stop());
      throw err instanceof Error ? err : new Error('Could not initialize video recorder.');
    }
  }

  const chunks: Blob[] = [];

  return new Promise<GeneratedStoryAsset>((resolve, reject) => {
    let rafId = 0;
    let settled = false;
    let stopping = false;

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        fail(new Error('Recording paused in background. Tap Retry to record again.'));
      }
    };

    const cleanup = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (signal) {
        signal.removeEventListener('abort', handleAbort);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      try {
        stream.getTracks().forEach((track) => track.stop());
      } catch {
        // Non-fatal track cleanup
      }
    };

    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch {
        // Ignore stop errors on failure
      }
      cleanup();
      reject(err instanceof Error ? err : new Error('Failed to record story video.'));
    };

    const stopRecorderSafely = () => {
      if (stopping) return;
      stopping = true;
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch (err) {
        fail(err);
      }
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch {
        // Ignore stop errors on abort
      }
      cleanup();
      reject(createAbortError());
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      fail(new Error('Video recording failed.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();

      const blob = new Blob(chunks, { type: 'video/mp4' });
      if (blob.size === 0) {
        reject(new Error('Recorded video was empty.'));
        return;
      }

      const filename = getVideoFilenameForModel(model);
      const file = new File([blob], filename, { type: 'video/mp4' });
      onProgress?.(1);
      resolve({ blob, file });
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    try {
      recorder.start();
      requestCanvasTrackFrame(stream);
    } catch (err) {
      fail(err);
      return;
    }

    const startTime = performance.now();
    const minFrameIntervalMs = Math.floor(1000 / STORY_VIDEO_FPS) - 2;
    let lastDrawTime = startTime;
    let lastReportedPct = 0;
    let finalFramePaintedAt: number | null = null;
    let restingFrameDrawn = false;

    const reportProgress = (p: number) => {
      const clamped = clamp01(p);
      const pct = Math.round(clamped * 100);
      if (pct !== lastReportedPct) {
        lastReportedPct = pct;
        onProgress?.(clamped);
      }
    };

    const tick = (now: number) => {
      if (settled || signal?.aborted) return;

      const elapsed = Math.max(0, now - startTime);
      if (elapsed < STORY_VIDEO_DURATION_MS) {
        if (now - lastDrawTime >= minFrameIntervalMs) {
          lastDrawTime = now;
          try {
            if (elapsed < STORY_ANIMATION_SETTLE_MS) {
              renderWrappedStoryFrame(canvas, model, elapsed);
            } else if (!restingFrameDrawn) {
              renderWrappedStoryFrame(canvas, model, STORY_VIDEO_DURATION_MS);
              restingFrameDrawn = true;
            }
          } catch (err) {
            fail(err);
            return;
          }
          reportProgress(elapsed / STORY_VIDEO_DURATION_MS);
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (finalFramePaintedAt === null) {
        try {
          if (!restingFrameDrawn) {
            renderWrappedStoryFrame(canvas, model, STORY_VIDEO_DURATION_MS);
            restingFrameDrawn = true;
          }
          requestCanvasTrackFrame(stream);
        } catch (err) {
          fail(err);
          return;
        }
        finalFramePaintedAt = now;
        reportProgress(1);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (now - finalFramePaintedAt < FINAL_FRAME_FLUSH_MS) {
        rafId = requestAnimationFrame(tick);
      } else {
        stopRecorderSafely();
      }
    };

    rafId = requestAnimationFrame(tick);
  });
}

/**
 * Generates a 20-second animated 1080×1920 `video/mp4` story Blob & File.
 * Uses WebCodecs + Mediabunny (non-fragmented, fast-start H.264 + silent AAC) when supported,
 * falling back to MediaRecorder otherwise.
 */
export async function recordWrappedStoryVideo(
  options: RecordWrappedStoryVideoOptions
): Promise<GeneratedStoryAsset> {
  if (options.signal?.aborted) {
    throw createAbortError();
  }

  await waitForStoryFonts();

  if (options.signal?.aborted) {
    throw createAbortError();
  }

  if (supportsWebCodecsVideoEncoding()) {
    try {
      const encoded = await encodeWrappedStoryWithMediabunny(options);
      if (encoded) return encoded;
    } catch (err) {
      if (isVideoAbortError(err)) {
        throw err;
      }
      // Fall back to MediaRecorder only if MediaRecorder MP4 is available
      if (!getSupportedStoryVideoMimeType()) {
        throw err;
      }
    }
  }

  return recordWrappedStoryWithMediaRecorder(options);
}
