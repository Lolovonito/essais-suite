import * as pdfjsLib from 'pdfjs-dist';

let workerConfigured = false;

export function ensurePdfWorkerConfigured(): void {
  if (workerConfigured) return;
  if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
    workerConfigured = true;
  }
}

export interface LoadedPdfHandle {
  numPages: number;
  renderPage(
    pageNumber: number,
    canvas: HTMLCanvasElement,
    scale?: number
  ): Promise<{ text: string; width: number; height: number }>;
  destroy(): Promise<void>;
}

export async function openPdfDocumentFromBytes(bytes: Uint8Array): Promise<LoadedPdfHandle> {
  ensurePdfWorkerConfigured();
  const cloned = new Uint8Array(bytes);
  const loadingTask = pdfjsLib.getDocument({ data: cloned });
  const pdfDoc = await loadingTask.promise;

  return {
    numPages: pdfDoc.numPages,
    async renderPage(pageNumber: number, canvas: HTMLCanvasElement, scale = 1.25) {
      const page = await pdfDoc.getPage(pageNumber);
      const viewport = page.getViewport({ scale });
      const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      }

      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      return {
        text,
        width: Math.floor(viewport.width),
        height: Math.floor(viewport.height),
      };
    },
    async destroy() {
      await pdfDoc.destroy();
    },
  };
}
