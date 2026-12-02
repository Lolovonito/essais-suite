import mermaid from 'mermaid';
import DOMPurify from 'dompurify';

let initialized = false;

export function ensureMermaidInitialized(): void {
  if (initialized) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: "'Source Sans 3', system-ui, sans-serif",
    flowchart: {
      curve: 'basis',
      padding: 14,
      htmlLabels: true,
    },
    themeVariables: {
      primaryColor: '#edf4f6',
      primaryTextColor: '#18232b',
      primaryBorderColor: '#0f5c6e',
      lineColor: '#536572',
      secondaryColor: '#ebf5f0',
      tertiaryColor: '#fbf3e6',
    },
  });
  initialized = true;
}

export async function renderMermaidToSvg(diagramId: string, code: string): Promise<string> {
  ensureMermaidInitialized();
  const safeId = diagramId.replace(/[^a-zA-Z0-9_-]/g, '');
  const { svg } = await mermaid.render(safeId || 'essaisDiagram', code);
  return DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    ADD_TAGS: ['foreignObject'],
  });
}

export async function svgToHighResPng(
  svgMarkup: string,
  scale = 2
): Promise<{ dataUrl: string; bytes: Uint8Array; width: number; height: number }> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');

  let width = 760;
  let height = 420;
  if (svgEl) {
    const vb = svgEl.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
    if (vb && vb.length === 4 && Number.isFinite(vb[2]) && Number.isFinite(vb[3]) && vb[2] > 0 && vb[3] > 0) {
      width = Math.round(vb[2]);
      height = Math.round(vb[3]);
    } else {
      const wAttr = parseFloat(svgEl.getAttribute('width') || '');
      const hAttr = parseFloat(svgEl.getAttribute('height') || '');
      if (Number.isFinite(wAttr) && wAttr > 0) width = Math.round(wAttr);
      if (Number.isFinite(hAttr) && hAttr > 0) height = Math.round(hAttr);
    }
    svgEl.setAttribute('width', String(width));
    svgEl.setAttribute('height', String(height));
    if (!svgEl.getAttribute('xmlns')) {
      svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }
  }

  const serialized = new XMLSerializer().serializeToString(doc.documentElement);
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('No se pudo rasterizar el diagrama SVG a PNG.'));
      img.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexto 2D no disponible.');

    ctx.fillStyle = '#fffefb';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1] ?? '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }

    return { dataUrl, bytes, width, height };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
