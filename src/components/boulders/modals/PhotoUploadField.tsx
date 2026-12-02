import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, X, AlertCircle } from 'lucide-react';
import { compressImage, CompressionResult } from '../../../lib/imageCompressor';

export interface PhotoUploadFieldProps {
  value: CompressionResult | null;
  onChange: (result: CompressionResult | null) => void;
  onCompressingChange?: (compressing: boolean) => void;
  activeColor?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export const PhotoUploadField: React.FC<PhotoUploadFieldProps> = ({
  value,
  onChange,
  onCompressingChange,
  activeColor = '#F59E0B',
  label = 'Photo',
  disabled = false,
  className = ''
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);

  // Use a managed Blob object URL for fast preview and strictly revoke on change/unmount
  useEffect(() => {
    if (!value?.file) {
      setPreviewObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(value.file);
    setPreviewObjectUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [value?.file]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so re-selecting the same image triggers onChange
    e.target.value = '';
    if (!file) return;

    setError(null);
    setCompressing(true);
    onCompressingChange?.(true);

    try {
      const result = await compressImage(file, 1200, 0.75);
      onChange(result);
    } catch (err) {
      console.error('Image compression failed:', err);
      setError('Could not process that image. Please try another photo.');
    } finally {
      setCompressing(false);
      onCompressingChange?.(false);
    }
  };

  const handleClear = () => {
    setError(null);
    onChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const previewSrc = previewObjectUrl || value?.dataUrl || '';

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {label && <span className="ds-label">{label}</span>}

      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        disabled={disabled || compressing}
        className="hidden"
      />

      {!value ? (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || compressing}
          className="min-h-[52px] flex items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed border-white/[0.14] hover:border-white/[0.28] bg-surface-elevated text-slate-200 hover:bg-surface-high transition-all text-xs font-semibold active-press disabled:opacity-60"
        >
          {compressing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin shrink-0" style={{ color: activeColor }} />
              <span>Compressing image...</span>
            </>
          ) : (
            <>
              <Camera className="w-4 h-4 shrink-0" style={{ color: activeColor }} />
              <span>Snap Photo or Upload Image</span>
            </>
          )}
        </button>
      ) : (
        <div className="relative rounded-lg overflow-hidden border border-white/[0.1] bg-carbon p-2.5 flex items-center gap-3">
          {previewSrc && (
            <img
              src={previewSrc}
              alt="Climb photo preview"
              className="w-16 h-16 object-cover rounded-md border border-white/[0.1] shrink-0"
            />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-slate-200 truncate">Photo ready</p>
            <p className="text-[11px] font-mono text-slate-400 tabular-nums">
              {(value.originalSize / 1024).toFixed(0)} KB → {(value.compressedSize / 1024).toFixed(0)} KB
            </p>
            <p className="text-[10px] font-mono text-emerald-400 tabular-nums">
              {value.width}×{value.height}px JPEG
            </p>
          </div>
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled}
            aria-label="Remove photo"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-surface-high transition-colors active-press shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-950/60 border border-rose-500/35 rounded-md px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
