import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Share2,
  Sparkles
} from 'lucide-react';
import { WrappedData } from '../../lib/wrappedEngine';
import {
  GeneratedStoryAsset,
  buildStoryCardModel,
  canSharePngFiles,
  canShareStoryFile,
  canShareVideoFiles,
  downloadStoryBlob,
  generateWrappedStoryPng,
  getContrastingInkColor,
  shareStoryFile
} from '../../lib/wrappedStoryCard';
import {
  canRecordAnimatedStoryVideo,
  getVideoFilenameForModel,
  isVideoAbortError,
  recordWrappedStoryVideo
} from '../../lib/wrappedStoryVideo';
import { ModalShell } from '../ui/ModalShell';

export interface WrappedStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: WrappedData;
  accentColor: string;
}

type StoryFormat = 'image' | 'video';
type RenderState = 'idle' | 'rendering' | 'ready' | 'error';
type VideoRenderState = 'idle' | 'recording' | 'ready' | 'error';

export const WrappedStoryModal: React.FC<WrappedStoryModalProps> = React.memo(
  ({ isOpen, onClose, data, accentColor }) => {
    const rawModel = useMemo(
      () => buildStoryCardModel(data, accentColor),
      [data, accentColor]
    );
    const modelKey = useMemo(() => JSON.stringify(rawModel), [rawModel]);
    const stableModelRef = useRef<{ key: string; value: typeof rawModel }>({
      key: modelKey,
      value: rawModel
    });
    if (stableModelRef.current.key !== modelKey) {
      stableModelRef.current = { key: modelKey, value: rawModel };
    }
    const model = stableModelRef.current.value;

    const supportsAnimatedVideo = useMemo(() => canRecordAnimatedStoryVideo(), []);
    const [format, setFormat] = useState<StoryFormat>('image');

    // Static PNG state
    const [pngState, setPngState] = useState<RenderState>('idle');
    const [pngAsset, setPngAsset] = useState<GeneratedStoryAsset | null>(null);
    const [pngPreviewUrl, setPngPreviewUrl] = useState<string | null>(null);
    const [pngError, setPngError] = useState<string | null>(null);
    const [pngNonce, setPngNonce] = useState(0);

    // Animated MP4 state
    const [videoState, setVideoState] = useState<VideoRenderState>('idle');
    const [videoProgress, setVideoProgress] = useState(0);
    const [videoAsset, setVideoAsset] = useState<GeneratedStoryAsset | null>(null);
    const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
    const [videoError, setVideoError] = useState<string | null>(null);
    const [videoNonce, setVideoNonce] = useState(0);

    const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const videoPreviewElRef = useRef<HTMLVideoElement | null>(null);
    const videoUrlRef = useRef<string | null>(null);
    const videoCacheModelRef = useRef<typeof model | null>(null);
    const videoAssetRef = useRef<GeneratedStoryAsset | null>(null);

    const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
      null
    );
    const [isSharing, setIsSharing] = useState(false);

    const revokeVideoUrl = useCallback(() => {
      if (videoUrlRef.current) {
        URL.revokeObjectURL(videoUrlRef.current);
        videoUrlRef.current = null;
      }
    }, []);

    // Reset format and cached video when modal closes or story model changes
    useEffect(() => {
      if (!isOpen) {
        setFormat('image');
        setFeedback(null);
      }
      revokeVideoUrl();
      videoAssetRef.current = null;
      videoCacheModelRef.current = null;
      setVideoAsset(null);
      setVideoPreviewUrl(null);
      setVideoState('idle');
      setVideoProgress(0);
      setVideoError(null);
    }, [isOpen, model, revokeVideoUrl]);

    // Ensure object URL is revoked on unmount
    useEffect(() => {
      return () => {
        revokeVideoUrl();
      };
    }, [revokeVideoUrl]);

    // Pre-generate static PNG on open so mobile Web Share fires inside the tap gesture
    useEffect(() => {
      if (!isOpen) {
        setPngAsset(null);
        setPngPreviewUrl(null);
        setPngState('idle');
        setPngError(null);
        return;
      }

      let cancelled = false;
      let localUrl: string | null = null;

      setPngAsset(null);
      setPngPreviewUrl(null);
      setPngState('rendering');
      setPngError(null);

      generateWrappedStoryPng(model)
        .then((generated) => {
          if (cancelled) return;
          localUrl = URL.createObjectURL(generated.blob);
          setPngAsset(generated);
          setPngPreviewUrl(localUrl);
          setPngState('ready');
        })
        .catch((err) => {
          if (cancelled) return;
          setPngError(
            err instanceof Error ? err.message : 'Could not render story image.'
          );
          setPngState('error');
        });

      return () => {
        cancelled = true;
        if (localUrl) {
          URL.revokeObjectURL(localUrl);
        }
      };
    }, [isOpen, model, pngNonce]);

    // Record live animated MP4 while preview plays when user selects Video mode
    useEffect(() => {
      if (!isOpen || format !== 'video' || !supportsAnimatedVideo) {
        return;
      }

      // Reuse already recorded video for this model when toggling Image <-> Video
      if (videoAssetRef.current && videoCacheModelRef.current === model) {
        setVideoState('ready');
        setVideoProgress(1);
        return;
      }

      const canvas = videoCanvasRef.current;
      if (!canvas) return;

      const controller = new AbortController();
      let cancelled = false;

      setVideoState('recording');
      setVideoProgress(0);
      setVideoError(null);
      setFeedback(null);

      recordWrappedStoryVideo({
        canvas,
        model,
        signal: controller.signal,
        onProgress: (p) => {
          if (!cancelled) {
            setVideoProgress(p);
          }
        }
      })
        .then((generated) => {
          if (cancelled) return;
          revokeVideoUrl();
          const url = URL.createObjectURL(generated.blob);
          videoUrlRef.current = url;
          videoAssetRef.current = generated;
          videoCacheModelRef.current = model;
          setVideoAsset(generated);
          setVideoPreviewUrl(url);
          setVideoProgress(1);
          setVideoState('ready');
        })
        .catch((err) => {
          if (cancelled || isVideoAbortError(err)) return;
          setVideoError(
            err instanceof Error ? err.message : 'Could not create animated story.'
          );
          setVideoState('error');
        });

      return () => {
        cancelled = true;
        controller.abort();
      };
    }, [isOpen, format, model, videoNonce, supportsAnimatedVideo, revokeVideoUrl]);

    // Ensure muted looping video preview reliably autoplays across React 18 / Chrome / iOS Safari
    useEffect(() => {
      if (format !== 'video' || videoState !== 'ready' || !videoPreviewUrl) return;
      const el = videoPreviewElRef.current;
      if (!el) return;
      el.defaultMuted = true;
      el.muted = true;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore autoplay restriction if user agent blocks playback
        });
      }
    }, [format, videoState, videoPreviewUrl]);

    // Clear temporary feedback toast automatically
    useEffect(() => {
      if (!feedback) return;
      const timer = setTimeout(() => setFeedback(null), 3200);
      return () => clearTimeout(timer);
    }, [feedback]);

    const activeAsset = format === 'video' ? videoAsset : pngAsset;
    const isActiveReady = format === 'video' ? videoState === 'ready' : pngState === 'ready';
    const activeFilename =
      format === 'video' ? getVideoFilenameForModel(model) : model.filename;

    const browserCanSharePng = useMemo(() => canSharePngFiles(), []);
    const browserCanShareVideo = useMemo(() => canShareVideoFiles(), []);

    const supportsFileShare = useMemo(() => {
      if (activeAsset) {
        return canShareStoryFile(activeAsset.file);
      }
      return format === 'video' ? browserCanShareVideo : browserCanSharePng;
    }, [activeAsset, format, browserCanSharePng, browserCanShareVideo]);

    const primaryButtonInk = useMemo(
      () => getContrastingInkColor(model.accentColor),
      [model.accentColor]
    );

    const supportsClipboardImage = useMemo(() => {
      if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
      return (
        typeof navigator.clipboard?.write === 'function' &&
        typeof window.ClipboardItem === 'function'
      );
    }, []);

    const handleShare = useCallback(async () => {
      if (!activeAsset || isSharing) return;
      setIsSharing(true);
      setFeedback(null);
      try {
        const result = await shareStoryFile(activeAsset.file, model);
        if (result === 'shared') {
          setFeedback({ kind: 'success', text: 'Shared!' });
        } else if (result === 'unsupported') {
          downloadStoryBlob(activeAsset.blob, activeFilename);
          setFeedback({
            kind: 'success',
            text: format === 'video' ? 'Saved video.' : 'Saved image.'
          });
        }
      } catch {
        setFeedback({
          kind: 'error',
          text: 'Could not share — try Save instead.'
        });
      } finally {
        setIsSharing(false);
      }
    }, [activeAsset, activeFilename, format, isSharing, model]);

    const handleDownload = useCallback(() => {
      if (!activeAsset) return;
      try {
        downloadStoryBlob(activeAsset.blob, activeFilename);
        setFeedback({
          kind: 'success',
          text: format === 'video' ? 'Saved video.' : 'Saved image.'
        });
      } catch {
        setFeedback({
          kind: 'error',
          text:
            format === 'video'
              ? 'Download failed. Try again or use Image.'
              : 'Download failed. Long-press the image to save it.'
        });
      }
    }, [activeAsset, activeFilename, format]);

    const handleCopyImage = useCallback(async () => {
      if (!pngAsset || !supportsClipboardImage || format !== 'image') return;
      try {
        const item = new window.ClipboardItem({ 'image/png': pngAsset.blob });
        await navigator.clipboard.write([item]);
        setFeedback({ kind: 'success', text: 'Copied to clipboard.' });
      } catch {
        setFeedback({
          kind: 'error',
          text: 'Could not copy — try Download instead.'
        });
      }
    }, [format, pngAsset, supportsClipboardImage]);

    const handleRetryVideo = useCallback(() => {
      revokeVideoUrl();
      videoAssetRef.current = null;
      videoCacheModelRef.current = null;
      setVideoAsset(null);
      setVideoPreviewUrl(null);
      setVideoError(null);
      setVideoProgress(0);
      setVideoState('recording');
      setVideoNonce((n) => n + 1);
    }, [revokeVideoUrl]);

    const handleSelectFormat = useCallback((next: StoryFormat) => {
      setFeedback(null);
      setFormat(next);
    }, []);

    const isPreparingVideo = format === 'video' && videoState === 'recording';
    const progressPct = Math.round(videoProgress * 100);

    const footerContent = (
      <div className="flex flex-col gap-2.5">
        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`text-xs font-semibold px-3 py-2 rounded-xl border flex items-center gap-2 ${
              feedback.kind === 'success'
                ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-400/30 text-rose-300'
            }`}
          >
            {feedback.kind === 'success' && <Check className="w-3.5 h-3.5 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          {supportsFileShare ? (
            <>
              <button
                type="button"
                disabled={!isActiveReady || isSharing}
                onClick={handleShare}
                style={{ backgroundColor: model.accentColor, color: primaryButtonInk }}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-opacity active-press disabled:opacity-50"
              >
                {isSharing || isPreparingVideo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
                <span>
                  {isPreparingVideo ? `Preparing… ${progressPct}%` : 'Share'}
                </span>
              </button>

              <button
                type="button"
                disabled={!isActiveReady}
                onClick={handleDownload}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/[0.1] text-slate-100 font-bold text-sm flex items-center justify-center gap-2 transition-colors active-press disabled:opacity-50 shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Save</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={!isActiveReady}
                onClick={handleDownload}
                style={{ backgroundColor: model.accentColor, color: primaryButtonInk }}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-opacity active-press disabled:opacity-50"
              >
                {isPreparingVideo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {isPreparingVideo ? `Preparing… ${progressPct}%` : 'Download'}
                </span>
              </button>

              {format === 'image' && supportsClipboardImage && (
                <button
                  type="button"
                  disabled={!isActiveReady}
                  onClick={handleCopyImage}
                  className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/[0.1] text-slate-100 font-bold text-sm flex items-center justify-center gap-2 transition-colors active-press disabled:opacity-50 shrink-0"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );

    return (
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        size="md"
        placement="responsive"
        title="Share Story"
        subtitle={model.shareTitle}
        headerIcon={
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center border"
            style={{
              backgroundColor: `${model.accentColor}1c`,
              borderColor: `${model.accentColor}45`,
              color: model.accentColor
            }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
        }
        footer={footerContent}
        bodyClassName="p-4 sm:p-5 flex flex-col items-center gap-3 bg-slate-950/60"
      >
        {supportsAnimatedVideo && (
          <div
            className="inline-flex items-center p-1 rounded-2xl bg-surface border border-white/[0.08]"
            role="tablist"
            aria-label="Story format"
          >
            <button
              type="button"
              role="tab"
              aria-selected={format === 'image'}
              onClick={() => handleSelectFormat('image')}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors active-press ${
                format === 'image'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Image</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={format === 'video'}
              onClick={() => handleSelectFormat('video')}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors active-press ${
                format === 'video'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Animated</span>
            </button>
          </div>
        )}

        {/* Story Preview */}
        <div className="relative h-[min(460px,56dvh)] sm:h-[min(510px,62dvh)] max-w-full aspect-[9/16] shrink-0 my-auto rounded-2xl overflow-hidden border border-white/[0.12] bg-[#080A0F] shadow-2xl flex items-center justify-center">
          {format === 'image' ? (
            pngState === 'ready' && pngPreviewUrl ? (
              <img
                src={pngPreviewUrl}
                alt={`${model.shareTitle} summary card`}
                className="w-full h-full object-contain select-none"
              />
            ) : pngState === 'error' ? (
              <div className="p-5 text-center flex flex-col items-center gap-3">
                <p className="text-xs text-rose-300 font-medium">
                  {pngError || 'Failed to generate story card.'}
                </p>
                <button
                  type="button"
                  onClick={() => setPngNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-white/10 active-press"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                <span className="font-mono text-[11px] uppercase tracking-wider">
                  Generating…
                </span>
              </div>
            )
          ) : (
            <>
              <canvas
                ref={videoCanvasRef}
                aria-label={`${model.shareTitle} animated preview`}
                className={
                  videoState === 'ready' || videoState === 'error'
                    ? 'hidden'
                    : 'w-full h-full object-contain select-none'
                }
              />

              {videoState === 'ready' && videoPreviewUrl && (
                <video
                  ref={videoPreviewElRef}
                  src={videoPreviewUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label={`${model.shareTitle} animated story`}
                  className="w-full h-full object-contain select-none"
                />
              )}

              {videoState === 'recording' && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/10">
                  <div
                    className="h-full transition-[width] duration-100 ease-linear"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor: model.accentColor
                    }}
                  />
                </div>
              )}

              {videoState === 'error' && (
                <div className="p-5 text-center flex flex-col items-center gap-3">
                  <p className="text-xs text-rose-300 font-medium">
                    {videoError || 'Could not create animated story.'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRetryVideo}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-white/10 active-press"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectFormat('image')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-elevated hover:bg-slate-800 text-xs font-bold text-slate-200 border border-white/10 active-press"
                    >
                      <span>Use Image</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </ModalShell>
    );
  }
);

WrappedStoryModal.displayName = 'WrappedStoryModal';
