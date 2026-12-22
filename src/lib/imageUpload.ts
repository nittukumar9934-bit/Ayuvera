export const MEDIA_SCHEME = 'media://';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB raw file safety cap
const TARGET_DATA_URL_MAX = 240_000; // ~240 KB encoded so Firestore docs stay compact
const HARD_DATA_URL_MAX = 340_000; // Safely below firestore.rules 350,000 cap

export interface CompressedImageResult {
  name: string;
  mimeType: 'image/webp' | 'image/jpeg';
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export function isMediaUrl(url: string | undefined | null): boolean {
  return Boolean(url && url.startsWith(MEDIA_SCHEME));
}

export function extractMediaId(url: string): string {
  return url.slice(MEDIA_SCHEME.length).trim();
}

export function toMediaUrl(id: string): string {
  return `${MEDIA_SCHEME}${id}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read that image file.'));
    };
    img.src = objectUrl;
  });
}

function detectCanvasMime(): 'image/webp' | 'image/jpeg' {
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    return probe.toDataURL('image/webp', 0.8).startsWith('data:image/webp')
      ? 'image/webp'
      : 'image/jpeg';
  } catch {
    return 'image/jpeg';
  }
}

export async function compressImageFile(
  file: File,
  maxDimension = 1000
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select an image file (JPG, PNG, or WebP).');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image is too large (max 10 MB before compression).');
  }

  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Invalid image dimensions.');
  }

  const mimeType = detectCanvasMime();
  let scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const qualities = [0.84, 0.74, 0.64, 0.52, 0.42];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image processing is unavailable in this browser.');
  }

  let bestUrl = '';
  let bestW = srcW;
  let bestH = srcH;

  for (let pass = 0; pass < 4; pass++) {
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));
    canvas.width = targetW;
    canvas.height = targetH;

    // Fill warm white backdrop so transparent PNGs never turn black in JPEG fallback
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const q of qualities) {
      const candidate = canvas.toDataURL(mimeType, q);
      bestUrl = candidate;
      bestW = targetW;
      bestH = targetH;
      if (candidate.length <= TARGET_DATA_URL_MAX) {
        return {
          name: file.name.slice(0, 120) || 'uploaded-image',
          mimeType,
          dataUrl: candidate,
          width: targetW,
          height: targetH,
          sizeBytes: candidate.length,
        };
      }
    }

    scale *= 0.75;
  }

  if (bestUrl.length > HARD_DATA_URL_MAX) {
    throw new Error('Image could not be compressed small enough. Try a smaller photo.');
  }

  return {
    name: file.name.slice(0, 120) || 'uploaded-image',
    mimeType,
    dataUrl: bestUrl,
    width: bestW,
    height: bestH,
    sizeBytes: bestUrl.length,
  };
}
