import type { RubricFileType, RubricSourceFile } from '../../core/types.ts';

export const MAX_RUBRIC_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_DOCUMENT_FILE_BYTES = MAX_RUBRIC_FILE_BYTES;
export const MAX_EXTRACTED_RUBRIC_CHARS = 40_000;

export const SUPPORTED_RUBRIC_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'] as const;

export const RUBRIC_FILE_ACCEPT =
  '.pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown';
export const DOCUMENT_FILE_ACCEPT = RUBRIC_FILE_ACCEPT;

export type RubricFileErrorCode =
  | 'INVALID_FILE'
  | 'UNSUPPORTED_TYPE'
  | 'FILE_TOO_LARGE'
  | 'EMPTY_FILE'
  | 'EMPTY_CONTENT'
  | 'PARSE_ERROR';

export class RubricFileError extends Error {
  readonly code: RubricFileErrorCode;

  constructor(code: RubricFileErrorCode, message: string) {
    super(message);
    this.name = 'RubricFileError';
    this.code = code;
  }
}

export interface RubricFileLike {
  name: string;
  size: number;
  type?: string;
  text?: () => Promise<string>;
  arrayBuffer?: () => Promise<ArrayBuffer>;
}

export interface ParseRubricFileOptions {
  maxBytes?: number;
  pdfExtractor?: (bytes: Uint8Array) => Promise<string>;
  docxExtractor?: (bytes: Uint8Array) => Promise<string>;
}

const MIME_TO_TYPE: Record<string, RubricFileType> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'text/x-markdown': 'md',
};

export function detectRubricFileType(fileName: string, mimeType = ''): RubricFileType | null {
  const cleanName = fileName.trim().toLowerCase();
  if (cleanName.endsWith('.pdf')) return 'pdf';
  if (cleanName.endsWith('.docx')) return 'docx';
  if (cleanName.endsWith('.txt')) return 'txt';
  if (cleanName.endsWith('.md') || cleanName.endsWith('.markdown')) return 'md';

  const cleanMime = mimeType.trim().toLowerCase().split(';')[0];
  if (cleanMime && cleanMime in MIME_TO_TYPE) {
    return MIME_TO_TYPE[cleanMime];
  }
  return null;
}

export function validateRubricFile(
  file: Pick<RubricFileLike, 'name' | 'size' | 'type'> | null | undefined,
  maxBytes = MAX_RUBRIC_FILE_BYTES
): { fileName: string; fileType: RubricFileType; size: number } {
  if (!file || typeof file.name !== 'string' || !file.name.trim()) {
    throw new RubricFileError('INVALID_FILE', 'Selecciona un archivo de rúbrica o guía válido.');
  }

  const fileType = detectRubricFileType(file.name, file.type ?? '');
  if (!fileType) {
    throw new RubricFileError(
      'UNSUPPORTED_TYPE',
      'Formato no soportado. Sube un archivo .pdf, .docx, .txt o .md.'
    );
  }

  if (typeof file.size !== 'number' || !Number.isFinite(file.size) || file.size <= 0) {
    throw new RubricFileError('EMPTY_FILE', 'El archivo seleccionado está vacío.');
  }

  if (file.size > maxBytes) {
    const limitMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new RubricFileError(
      'FILE_TOO_LARGE',
      `El archivo supera el límite máximo permitido de ${limitMb} MB.`
    );
  }

  return {
    fileName: file.name.trim(),
    fileType,
    size: file.size,
  };
}

function normalizeExtractedText(raw: string): string {
  const cleaned = raw
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleaned.length > MAX_EXTRACTED_RUBRIC_CHARS) {
    return cleaned.slice(0, MAX_EXTRACTED_RUBRIC_CHARS).trim();
  }
  return cleaned;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function extractPlainTextFromWordXml(xml: string): string {
  const paragraphs: string[] = [];
  const pMatches = xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g);

  if (!pMatches || pMatches.length === 0) {
    const fallbackRuns = Array.from(xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)).map((m) =>
      decodeXmlEntities(m[1])
    );
    return normalizeExtractedText(fallbackRuns.join(' '));
  }

  for (const pXml of pMatches) {
    const tokenRx = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab(?:\s[^>]*)?\/>|<w:(?:br|cr)(?:\s[^>]*)?\/>/g;
    let line = '';
    let match: RegExpExecArray | null;
    while ((match = tokenRx.exec(pXml)) !== null) {
      if (match[1] !== undefined) {
        line += decodeXmlEntities(match[1]);
      } else if (match[0].startsWith('<w:tab')) {
        line += '\t';
      } else {
        line += '\n';
      }
    }
    const trimmed = line.trim();
    if (trimmed) paragraphs.push(trimmed);
  }

  return normalizeExtractedText(paragraphs.join('\n'));
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new RubricFileError(
      'PARSE_ERROR',
      'Este navegador no admite descompresión nativa de archivos .docx. Exporta tu guía a .pdf o .txt.'
    );
  }

  const stream = new Blob([compressed.slice().buffer]).stream().pipeThrough(
    new DecompressionStream('deflate-raw')
  );
  const response = new Response(stream);
  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Extrae el texto plano de `word/document.xml` dentro de un archivo `.docx`
 * leyendo directamente el Directorio Central ZIP en cliente (sin dependencias externas).
 */
export async function extractTextFromDocxBytes(bytes: Uint8Array): Promise<string> {
  if (bytes.length < 22) {
    throw new RubricFileError('PARSE_ERROR', 'El archivo .docx está incompleto o dañado.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minEocd = Math.max(0, bytes.length - 65_557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new RubricFileError(
      'PARSE_ERROR',
      'El archivo seleccionado no es un documento .docx válido (paquete ZIP inválido).'
    );
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');

  let pos = centralDirOffset;
  let targetEntry: {
    compressionMethod: number;
    compressedSize: number;
    localHeaderOffset: number;
  } | null = null;

  for (let idx = 0; idx < totalEntries && pos + 46 <= bytes.length; idx++) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;

    const compressionMethod = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);

    const entryName = decoder
      .decode(bytes.subarray(pos + 46, pos + 46 + nameLen))
      .replace(/\\/g, '/')
      .toLowerCase();

    if (entryName === 'word/document.xml') {
      targetEntry = { compressionMethod, compressedSize, localHeaderOffset };
      break;
    }

    pos += 46 + nameLen + extraLen + commentLen;
  }

  if (!targetEntry) {
    throw new RubricFileError(
      'PARSE_ERROR',
      'No se encontró el contenido principal (word/document.xml) dentro del archivo .docx.'
    );
  }

  const lh = targetEntry.localHeaderOffset;
  if (lh + 30 > bytes.length || view.getUint32(lh, true) !== 0x04034b50) {
    throw new RubricFileError('PARSE_ERROR', 'Encabezado interno del archivo .docx dañado.');
  }

  const localNameLen = view.getUint16(lh + 26, true);
  const localExtraLen = view.getUint16(lh + 28, true);
  const dataStart = lh + 30 + localNameLen + localExtraLen;
  const dataEnd = dataStart + targetEntry.compressedSize;
  if (dataEnd > bytes.length) {
    throw new RubricFileError('PARSE_ERROR', 'El contenido comprimido del .docx está truncado.');
  }

  const compressedData = bytes.subarray(dataStart, dataEnd);
  let xmlBytes: Uint8Array;

  if (targetEntry.compressionMethod === 0) {
    xmlBytes = compressedData;
  } else if (targetEntry.compressionMethod === 8) {
    try {
      xmlBytes = await inflateRawBytes(compressedData);
    } catch (err) {
      if (err instanceof RubricFileError) throw err;
      throw new RubricFileError(
        'PARSE_ERROR',
        'No se pudo descomprimir el contenido del archivo .docx.'
      );
    }
  } else {
    throw new RubricFileError(
      'PARSE_ERROR',
      `Método de compresión ZIP no soportado (${targetEntry.compressionMethod}) en el archivo .docx.`
    );
  }

  const xmlText = decoder.decode(xmlBytes);
  return extractPlainTextFromWordXml(xmlText);
}

/**
 * Extrae texto plano página por página desde un archivo PDF usando `pdfjs-dist` en cliente.
 */
export async function extractTextFromPdfBytes(bytes: Uint8Array): Promise<string> {
  try {
    const pdfjsLib = await import('pdfjs-dist');
    const { ensurePdfWorkerConfigured } = await import('../reader/pdfRenderer.ts');
    ensurePdfWorkerConfigured();

    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes) });
    const pdfDoc = await loadingTask.promise;

    try {
      const pages: string[] = [];
      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const content = await page.getTextContent();
        let pageText = '';
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const str = item.str ?? '';
          const hasEol = 'hasEOL' in item && Boolean(item.hasEOL);
          pageText += str;
          pageText += hasEol ? '\n' : ' ';
        }
        const cleanedPage = pageText.replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
        if (cleanedPage) pages.push(cleanedPage);
      }
      return normalizeExtractedText(pages.join('\n\n'));
    } finally {
      await pdfDoc.destroy();
    }
  } catch (err) {
    if (err instanceof RubricFileError) throw err;
    throw new RubricFileError(
      'PARSE_ERROR',
      'No fue posible leer el archivo PDF. Verifica que no esté protegido con contraseña ni dañado.'
    );
  }
}

async function readTextFromFile(file: RubricFileLike): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  if (typeof file.arrayBuffer === 'function') {
    const buf = await file.arrayBuffer();
    return new TextDecoder('utf-8').decode(new Uint8Array(buf));
  }
  if (typeof FileReader !== 'undefined' && file instanceof Blob) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () =>
        reject(new RubricFileError('PARSE_ERROR', 'No se pudo leer el archivo de texto.'));
      reader.readAsText(file);
    });
  }
  throw new RubricFileError('PARSE_ERROR', 'No fue posible leer el contenido del archivo.');
}

async function readBytesFromFile(file: RubricFileLike): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') {
    const buf = await file.arrayBuffer();
    return new Uint8Array(buf);
  }
  if (typeof FileReader !== 'undefined' && file instanceof Blob) {
    return new Promise<Uint8Array>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) {
          resolve(new Uint8Array(reader.result));
        } else {
          reject(new RubricFileError('PARSE_ERROR', 'No se pudo leer los bytes del archivo.'));
        }
      };
      reader.onerror = () =>
        reject(new RubricFileError('PARSE_ERROR', 'No se pudo leer los bytes del archivo.'));
      reader.readAsArrayBuffer(file);
    });
  }
  throw new RubricFileError('PARSE_ERROR', 'No fue posible acceder al contenido binario del archivo.');
}

export async function parseRubricFile(
  file: RubricFileLike,
  options: ParseRubricFileOptions = {}
): Promise<RubricSourceFile> {
  const { fileName, fileType } = validateRubricFile(file, options.maxBytes ?? MAX_RUBRIC_FILE_BYTES);

  let rawText = '';
  if (fileType === 'txt' || fileType === 'md') {
    rawText = await readTextFromFile(file);
  } else if (fileType === 'docx') {
    const bytes = await readBytesFromFile(file);
    const extractor = options.docxExtractor ?? extractTextFromDocxBytes;
    rawText = await extractor(bytes);
  } else {
    const bytes = await readBytesFromFile(file);
    const extractor = options.pdfExtractor ?? extractTextFromPdfBytes;
    rawText = await extractor(bytes);
  }

  const extractedText = normalizeExtractedText(rawText);
  if (!extractedText) {
    throw new RubricFileError(
      'EMPTY_CONTENT',
      'No se encontró texto legible en el archivo. Si es un PDF escaneado como imagen, copia las indicaciones manualmente o usa un documento con texto seleccionable.'
    );
  }

  return {
    sourceFileName: fileName,
    fileType,
    extractedText,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * Helper compartido en cliente para extraer texto plano de cualquier documento académico
 * (.pdf, .docx, .txt, .md, máx. 10 MB) reutilizando el mismo parser de rúbricas.
 */
export const extractDocumentFileText = parseRubricFile;
