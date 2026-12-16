import {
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

const VIDEO_BITS_PER_SECOND = 6_000_000;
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

/**
 * Probes whether the browser supports direct in-browser MP4 video recording
 * from an HTMLCanvasElement (modern iOS Safari 17+ and Chrome/Edge).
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
  return getSupportedStoryVideoMimeType() !== null;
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
 * Plays the 5.5s animated 1080×1920 story directly onto `canvas` while capturing it
 * in real time into an Instagram-ready `video/mp4` Blob & File.
 */
export async function recordWrappedStoryVideo(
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

  await waitForStoryFonts();

  if (signal?.aborted) {
    throw createAbortError();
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
    const minFrameIntervalMs = Math.floor(1000 / STORY_VIDEO_FPS) - 2; // ~31ms for steady 30fps even on 120Hz displays
    let lastDrawTime = startTime;
    let lastReportedPct = 0;
    let finalFramePaintedAt: number | null = null;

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
            renderWrappedStoryFrame(canvas, model, elapsed);
          } catch (err) {
            fail(err);
            return;
          }
          reportProgress(elapsed / STORY_VIDEO_DURATION_MS);
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Draw crisp final resting frame and allow >=120ms for encoder flush across 60Hz & 120Hz displays
      if (finalFramePaintedAt === null) {
        try {
          renderWrappedStoryFrame(canvas, model, STORY_VIDEO_DURATION_MS);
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
