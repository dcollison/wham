/**
 * Client-side image compression utility using HTML5 Canvas.
 * Specifications:
 * - Output format: JPEG
 * - Max dimension width/height: 1200px (proportional scale)
 * - Compression quality: 0.75
 * - Guaranteed URL.revokeObjectURL and canvas backing-store cleanup on all exit paths.
 */

export interface CompressionResult {
  file: File;
  dataUrl: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

function buildCompressedFileName(originalName: string): string {
  const baseName = originalName.trim().replace(/\.[^/.]+$/, '');
  return `${baseName || 'photo'}.jpg`;
}

export async function compressImage(
  file: File,
  maxWidth = 1200,
  quality = 0.75
): Promise<CompressionResult> {
  if (!file) {
    throw new Error('No image file provided for compression');
  }

  const safeMaxDim = Number.isFinite(maxWidth) && maxWidth > 0 ? Math.round(maxWidth) : 1200;
  const safeQuality = Number.isFinite(quality)
    ? Math.min(1, Math.max(0.1, quality))
    : 0.75;

  const objectUrl = URL.createObjectURL(file);
  let objectUrlRevoked = false;

  const revokeObjectUrl = () => {
    if (!objectUrlRevoked) {
      objectUrlRevoked = true;
      URL.revokeObjectURL(objectUrl);
    }
  };

  return new Promise<CompressionResult>((resolve, reject) => {
    const img = new Image();

    img.onload = () => {
      let canvas: HTMLCanvasElement | null = null;
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        // Release decoded source blob URL immediately once dimensions/bitmap are available
        if (width <= 0 || height <= 0) {
          revokeObjectUrl();
          reject(new Error('Image has invalid dimensions'));
          return;
        }

        // Calculate proportional scale constraining max(width, height)
        const maxDim = Math.max(width, height);
        if (maxDim > safeMaxDim) {
          const ratio = safeMaxDim / maxDim;
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          releaseCanvas(canvas);
          revokeObjectUrl();
          reject(new Error('Unable to get 2D canvas context'));
          return;
        }

        // Fill background with white in case of transparent PNG inputs
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Draw and scale image
        ctx.drawImage(img, 0, 0, width, height);
        revokeObjectUrl();

        const activeCanvas = canvas;
        // Encode JPEG once via toBlob and read dataUrl from the resulting blob
        activeCanvas.toBlob(
          (blob) => {
            releaseCanvas(activeCanvas);

            if (!blob) {
              reject(new Error('Canvas blob generation failed'));
              return;
            }

            const compressedFile = new File([blob], buildCompressedFileName(file.name), {
              type: 'image/jpeg',
              lastModified: Date.now()
            });

            const blobReader = new FileReader();
            blobReader.onloadend = () => {
              resolve({
                file: compressedFile,
                dataUrl: typeof blobReader.result === 'string' ? blobReader.result : '',
                originalSize: file.size,
                compressedSize: blob.size,
                width,
                height
              });
            };
            blobReader.onerror = () => {
              reject(new Error('Failed to read compressed blob as data URL'));
            };
            blobReader.readAsDataURL(blob);
          },
          'image/jpeg',
          safeQuality
        );
      } catch (err: unknown) {
        if (canvas) {
          releaseCanvas(canvas);
        }
        revokeObjectUrl();
        reject(err instanceof Error ? err : new Error('Failed to compress image'));
      }
    };

    img.onerror = () => {
      revokeObjectUrl();
      reject(new Error('Failed to load image for compression'));
    };

    img.src = objectUrl;
  });
}
