import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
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
  downloadStoryBlob,
  generateWrappedStoryPng,
  getContrastingInkColor,
  shareStoryFile
} from '../../lib/wrappedStoryCard';
import { ModalShell } from '../ui/ModalShell';

export interface WrappedStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: WrappedData;
  accentColor: string;
}

type RenderState = 'idle' | 'rendering' | 'ready' | 'error';

export const WrappedStoryModal: React.FC<WrappedStoryModalProps> = React.memo(
  ({ isOpen, onClose, data, accentColor }) => {
    const model = useMemo(
      () => buildStoryCardModel(data, accentColor),
      [data, accentColor]
    );

    const [renderState, setRenderState] = useState<RenderState>('idle');
    const [asset, setAsset] = useState<GeneratedStoryAsset | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [renderError, setRenderError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
      null
    );
    const [isSharing, setIsSharing] = useState(false);
    const [renderNonce, setRenderNonce] = useState(0);

    // Pre-generate the exact 1080x1920 PNG on open so mobile Web Share fires inside the tap gesture
    useEffect(() => {
      if (!isOpen) {
        setAsset(null);
        setPreviewUrl(null);
        setRenderState('idle');
        setRenderError(null);
        setFeedback(null);
        return;
      }

      let cancelled = false;
      let localUrl: string | null = null;

      // Clear any previous climber's asset/URL immediately before re-rendering
      setAsset(null);
      setPreviewUrl(null);
      setRenderState('rendering');
      setRenderError(null);
      setFeedback(null);

      generateWrappedStoryPng(model)
        .then((generated) => {
          if (cancelled) return;
          localUrl = URL.createObjectURL(generated.blob);
          setAsset(generated);
          setPreviewUrl(localUrl);
          setRenderState('ready');
        })
        .catch((err) => {
          if (cancelled) return;
          setRenderError(
            err instanceof Error ? err.message : 'Could not render story image.'
          );
          setRenderState('error');
        });

      return () => {
        cancelled = true;
        if (localUrl) {
          URL.revokeObjectURL(localUrl);
        }
      };
    }, [isOpen, model, renderNonce]);

    // Clear temporary feedback toast automatically
    useEffect(() => {
      if (!feedback) return;
      const timer = setTimeout(() => setFeedback(null), 3200);
      return () => clearTimeout(timer);
    }, [feedback]);

    const browserCanSharePng = useMemo(() => canSharePngFiles(), []);
    const supportsFileShare = useMemo(
      () => (asset ? canShareStoryFile(asset.file) : browserCanSharePng),
      [asset, browserCanSharePng]
    );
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
      if (!asset || isSharing) return;
      setIsSharing(true);
      setFeedback(null);
      try {
        const result = await shareStoryFile(asset.file, model);
        if (result === 'shared') {
          setFeedback({ kind: 'success', text: 'Shared!' });
        } else if (result === 'unsupported') {
          downloadStoryBlob(asset.blob, model.filename);
          setFeedback({ kind: 'success', text: 'Saved image.' });
        }
      } catch {
        setFeedback({
          kind: 'error',
          text: 'Could not share — try Save instead.'
        });
      } finally {
        setIsSharing(false);
      }
    }, [asset, isSharing, model]);

    const handleDownload = useCallback(() => {
      if (!asset) return;
      try {
        downloadStoryBlob(asset.blob, model.filename);
        setFeedback({
          kind: 'success',
          text: 'Saved image.'
        });
      } catch {
        setFeedback({
          kind: 'error',
          text: 'Download failed. Long-press the image to save it.'
        });
      }
    }, [asset, model.filename]);

    const handleCopyImage = useCallback(async () => {
      if (!asset || !supportsClipboardImage) return;
      try {
        const item = new window.ClipboardItem({ 'image/png': asset.blob });
        await navigator.clipboard.write([item]);
        setFeedback({ kind: 'success', text: 'Copied to clipboard.' });
      } catch {
        setFeedback({
          kind: 'error',
          text: 'Could not copy — try Download instead.'
        });
      }
    }, [asset, supportsClipboardImage]);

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
                disabled={renderState !== 'ready' || isSharing}
                onClick={handleShare}
                style={{ backgroundColor: model.accentColor, color: primaryButtonInk }}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-opacity active-press disabled:opacity-50"
              >
                {isSharing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
                <span>Share</span>
              </button>

              <button
                type="button"
                disabled={renderState !== 'ready'}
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
                disabled={renderState !== 'ready'}
                onClick={handleDownload}
                style={{ backgroundColor: model.accentColor, color: primaryButtonInk }}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-opacity active-press disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>

              {supportsClipboardImage && (
                <button
                  type="button"
                  disabled={renderState !== 'ready'}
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
        {/* 9:16 Exact PNG Preview */}
        <div className="relative h-[min(480px,60dvh)] sm:h-[min(524px,64dvh)] max-w-full aspect-[9/16] shrink-0 my-auto rounded-2xl overflow-hidden border border-white/[0.12] bg-[#080A0F] shadow-2xl flex items-center justify-center">
          {renderState === 'ready' && previewUrl ? (
            <img
              src={previewUrl}
              alt={`${model.shareTitle} summary card`}
              className="w-full h-full object-contain select-none"
            />
          ) : renderState === 'error' ? (
            <div className="p-5 text-center flex flex-col items-center gap-3">
              <p className="text-xs text-rose-300 font-medium">
                {renderError || 'Failed to generate story card.'}
              </p>
              <button
                type="button"
                onClick={() => setRenderNonce((n) => n + 1)}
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
          )}
        </div>
      </ModalShell>
    );
  }
);

WrappedStoryModal.displayName = 'WrappedStoryModal';
