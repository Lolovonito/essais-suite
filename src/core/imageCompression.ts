import { compactProjectFiguresForStorage } from './essaiFormat.ts';
import type { EssayFigure, EssayProject } from './types.ts';

export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  originalBytes: number;
  mimeType: string;
}

const DEFAULT_MAX_WIDTH = 1280;
const DEFAULT_MAX_BYTES = 120_000; // ~120 KB por imagen (óptimo para Firestore 1 MiB y APA 7 nítido)
const QUALITY_STEPS = [0.84, 0.76, 0.68, 0.6, 0.52];

function estimateDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return Math.floor((b64.length * 3) / 4);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    img.src = src;
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.readAsDataURL(blob);
  });
}

function encodeCanvasBestFormat(canvas: HTMLCanvasElement, quality: number): {
  dataUrl: string;
  mimeType: string;
} {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return { dataUrl: webp, mimeType: 'image/webp' };
  }
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), mimeType: 'image/jpeg' };
}

/**
 * Comprime una imagen (File, Blob o dataURL) al mínimo peso posible sin pérdida visual apreciable
 * usando redimensionado proporcional + WebP adaptativo (con fallback a JPEG).
 */
export async function compressImageToDataUrl(
  input: File | Blob | string,
  opts?: { maxWidth?: number; maxBytes?: number }
): Promise<CompressedImageResult> {
  const maxWidth = opts?.maxWidth ?? DEFAULT_MAX_WIDTH;
  const maxBytes = opts?.maxBytes ?? DEFAULT_MAX_BYTES;

  const sourceUrl = typeof input === 'string' ? input : await readBlobAsDataUrl(input);
  const originalBytes = typeof input === 'string' ? estimateDataUrlBytes(input) : input.size;

  if (typeof document === 'undefined') {
    return {
      dataUrl: sourceUrl,
      width: 0,
      height: 0,
      bytes: originalBytes,
      originalBytes,
      mimeType: sourceUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/png',
    };
  }

  const img = await loadImageElement(sourceUrl);
  const natW = img.naturalWidth || img.width || 1200;
  const natH = img.naturalHeight || img.height || 800;

  let scale = natW > maxWidth ? maxWidth / natW : 1;
  let best: { dataUrl: string; width: number; height: number; bytes: number; mimeType: string } | null =
    null;

  for (let pass = 0; pass < 2; pass++) {
    const targetW = Math.max(1, Math.round(natW * scale));
    const targetH = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const q of QUALITY_STEPS) {
      const encoded = encodeCanvasBestFormat(canvas, q);
      const bytes = estimateDataUrlBytes(encoded.dataUrl);
      best = {
        dataUrl: encoded.dataUrl,
        width: targetW,
        height: targetH,
        bytes,
        mimeType: encoded.mimeType,
      };
      if (bytes <= maxBytes) {
        return { ...best, originalBytes };
      }
    }

    // Si aún excede el objetivo tras bajar calidad, reducimos resolución 22% en una segunda pasada
    scale *= 0.78;
  }

  if (best) {
    return { ...best, originalBytes };
  }

  return {
    dataUrl: sourceUrl,
    width: natW,
    height: natH,
    bytes: originalBytes,
    originalBytes,
    mimeType: 'image/png',
  };
}

/**
 * Garantiza que todas las figuras del proyecto estén optimizadas antes de guardar en `.essai` o Firestore.
 */
export async function optimizeProjectImagesForStorage(
  project: EssayProject
): Promise<EssayProject> {
  const compacted = compactProjectFiguresForStorage(project);
  if (!compacted.figures?.length || typeof document === 'undefined') {
    return compacted;
  }

  const nextFigures: EssayFigure[] = [];
  for (const fig of compacted.figures) {
    if (!fig.pngDataUrl || fig.svgMarkup) {
      nextFigures.push(fig);
      continue;
    }
    const currentBytes = estimateDataUrlBytes(fig.pngDataUrl);
    const alreadyCompactWebp =
      fig.pngDataUrl.startsWith('data:image/webp') && currentBytes <= DEFAULT_MAX_BYTES;
    if (alreadyCompactWebp) {
      nextFigures.push(fig);
      continue;
    }
    try {
      const compressed = await compressImageToDataUrl(fig.pngDataUrl, {
        maxWidth: DEFAULT_MAX_WIDTH,
        maxBytes: DEFAULT_MAX_BYTES,
      });
      nextFigures.push({
        ...fig,
        pngDataUrl: compressed.dataUrl,
        width: compressed.width || fig.width,
        height: compressed.height || fig.height,
      });
    } catch {
      nextFigures.push(fig);
    }
  }

  return { ...compacted, figures: nextFigures };
}

/**
 * Comprime un escudo/logo institucional (PNG, JPG o WebP) en cliente a un máximo de
 * 300px en su lado mayor y < 150 KB, preservando nitidez para portadas APA 7 (.docx y PDF).
 */
export async function compressInstitutionalLogo(
  input: File | Blob | string,
  opts?: { maxDimension?: number; maxBytes?: number }
): Promise<CompressedImageResult> {
  const maxDim = opts?.maxDimension ?? 300;
  const maxBytes = opts?.maxBytes ?? 145_000;

  if (typeof input !== 'string' && 'type' in input && input.type) {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(input.type.toLowerCase())) {
      throw new Error('Formato no admitido. Usa una imagen PNG, JPG o WebP para el escudo.');
    }
  }

  const sourceUrl = typeof input === 'string' ? input : await readBlobAsDataUrl(input);
  const originalBytes = typeof input === 'string' ? estimateDataUrlBytes(input) : input.size;

  if (typeof document === 'undefined') {
    return {
      dataUrl: sourceUrl,
      width: Math.min(maxDim, 200),
      height: Math.min(maxDim, 200),
      bytes: originalBytes,
      originalBytes,
      mimeType: sourceUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
    };
  }

  const img = await loadImageElement(sourceUrl);
  const natW = img.naturalWidth || img.width || maxDim;
  const natH = img.naturalHeight || img.height || maxDim;
  const longest = Math.max(natW, natH, 1);
  let scale = longest > maxDim ? maxDim / longest : 1;

  for (let pass = 0; pass < 3; pass++) {
    const targetW = Math.max(1, Math.min(maxDim, Math.round(natW * scale)));
    const targetH = Math.max(1, Math.min(maxDim, Math.round(natH * scale)));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Preferir PNG con fondo transparente si cabe holgadamente en < 150 KB
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const pngUrl = canvas.toDataURL('image/png');
    const pngBytes = estimateDataUrlBytes(pngUrl);
    if (pngBytes <= maxBytes) {
      return {
        dataUrl: pngUrl,
        width: targetW,
        height: targetH,
        bytes: pngBytes,
        originalBytes,
        mimeType: 'image/png',
      };
    }

    // Fallback a WebP/JPEG sobre papel blanco limpio para garantizar < 150 KB
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    for (const q of QUALITY_STEPS) {
      const encoded = encodeCanvasBestFormat(canvas, q);
      const bytes = estimateDataUrlBytes(encoded.dataUrl);
      if (bytes <= maxBytes) {
        return {
          dataUrl: encoded.dataUrl,
          width: targetW,
          height: targetH,
          bytes,
          originalBytes,
          mimeType: encoded.mimeType,
        };
      }
    }
    scale *= 0.8;
  }

  return compressImageToDataUrl(sourceUrl, { maxWidth: maxDim, maxBytes });
}

/**
 * Convierte un dataURL WebP a JPEG compatible con Word OOXML (.docx) al vuelo.
 * Si ya es PNG o JPEG, lo devuelve intacto sin re-codificar.
 */
export async function ensureDocxCompatibleImageDataUrl(dataUrl: string): Promise<{
  dataUrl: string;
  type: 'png' | 'jpg';
}> {
  if (dataUrl.startsWith('data:image/png')) {
    return { dataUrl, type: 'png' };
  }
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return { dataUrl, type: 'jpg' };
  }
  if (typeof document === 'undefined') {
    return { dataUrl, type: 'png' };
  }

  const img = await loadImageElement(dataUrl);
  const w = img.naturalWidth || img.width || 1000;
  const h = img.naturalHeight || img.height || 600;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl, type: 'png' };

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return { dataUrl: canvas.toDataURL('image/jpeg', 0.92), type: 'jpg' };
}
