import { formatApaReference, getSortedBibliography, isBlockQuote } from './apa.ts';
import type { EssayProject } from './types.ts';

const encoder = new TextEncoder();

// Tabla CRC-32 precalculada para empaquetado ZIP estándar sin dependencias
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipArchive(
  files: Array<{ path: string; content: string | Uint8Array }>
): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.path);
    const data = typeof file.content === 'string' ? encoder.encode(file.content) : file.content;
    const crc = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);

    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    centralParts.push(central);
    offset += local.length + data.length;
  }

  const centralSize = centralParts.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const totalSize = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

function xmlEsc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wRun(text: string, opts?: { bold?: boolean; italic?: boolean }): string {
  const rPr =
    opts?.bold || opts?.italic
      ? `<w:rPr>${opts.bold ? '<w:b/>' : ''}${opts.italic ? '<w:i/>' : ''}</w:rPr>`
      : '';
  return `<w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;
}

function wParagraph(
  runsXml: string,
  opts?: {
    align?: 'center' | 'left';
    firstLine?: number;
    left?: number;
    hanging?: number;
    pageBreakBefore?: boolean;
    before?: number;
    after?: number;
  }
): string {
  const jc = opts?.align === 'center' ? '<w:jc w:val="center"/>' : '';
  const indAttrs = [
    opts?.left !== undefined ? `w:left="${opts.left}"` : '',
    opts?.firstLine !== undefined ? `w:firstLine="${opts.firstLine}"` : '',
    opts?.hanging !== undefined ? `w:hanging="${opts.hanging}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const ind = indAttrs ? `<w:ind ${indAttrs}/>` : '';
  const spacing = `<w:spacing w:before="${opts?.before ?? 0}" w:after="${opts?.after ?? 0}" w:line="480" w:lineRule="auto"/>`;
  const pb = opts?.pageBreakBefore ? '<w:pageBreakBefore/>' : '';
  return `<w:p><w:pPr>${pb}${spacing}${ind}${jc}</w:pPr>${runsXml}</w:p>`;
}

export function buildApa7DocxBytes(project: EssayProject): Uint8Array {
  const bibliography = project.meta.useApaBibliography ? getSortedBibliography(project) : [];
  const baseTitle = project.meta.title.trim() || 'Mi ensayo';
  const sub = project.meta.subtitle.trim();
  const fullTitle = sub
    ? /[?!.]$/.test(baseTitle)
      ? `${baseTitle} ${sub}`
      : `${baseTitle}: ${sub}`
    : baseTitle;

  const paragraphs: string[] = [];

  // Portada estudiantil APA 7
  paragraphs.push(
    wParagraph(wRun(fullTitle, { bold: true }), { align: 'center', before: 2160, after: 480 })
  );
  paragraphs.push(
    wParagraph(wRun(project.meta.author || 'Estudiante'), { align: 'center' })
  );
  if (project.meta.institution) {
    paragraphs.push(wParagraph(wRun(project.meta.institution), { align: 'center' }));
  }
  if (project.meta.course) {
    paragraphs.push(wParagraph(wRun(project.meta.course), { align: 'center' }));
  }
  if (project.meta.instructor) {
    paragraphs.push(wParagraph(wRun(project.meta.instructor), { align: 'center' }));
  }
  paragraphs.push(wParagraph(wRun(project.meta.date || ''), { align: 'center' }));

  // Cuerpo del ensayo (Página 2)
  paragraphs.push(
    wParagraph(wRun(fullTitle, { bold: true }), { align: 'center', pageBreakBefore: true })
  );

  const sections = [
    project.intro.content,
    ...project.facets.map((f) => f.content),
    project.conclusion.content,
  ];

  for (const raw of sections) {
    for (const para of raw
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)) {
      const startsQuoted = para.startsWith('«') || para.startsWith('"') || para.startsWith('“');
      if (startsQuoted && isBlockQuote(para)) {
        const clean = para.replace(/^[«"“]|[»"”]$/g, '');
        paragraphs.push(wParagraph(wRun(clean), { left: 720 }));
      } else {
        paragraphs.push(wParagraph(wRun(para), { firstLine: 720 }));
      }
    }
  }

  // Referencias APA 7 con sangría francesa real (left=720, hanging=720)
  if (bibliography.length > 0) {
    paragraphs.push(
      wParagraph(wRun('Referencias', { bold: true }), {
        align: 'center',
        pageBreakBefore: true,
      })
    );
    for (const src of bibliography) {
      const r = formatApaReference(src);
      const runs = [
        wRun(`${r.authorsAndYear} `),
        wRun(r.title, { italic: r.italicTitle }),
        r.venueItalic ? wRun(` ${r.venueItalic}`, { italic: true }) : '',
        r.venueRest ? wRun(r.venueRest) : '',
        r.url ? wRun(` ${r.url}`) : '',
      ]
        .filter(Boolean)
        .join('');
      paragraphs.push(wParagraph(runs, { left: 720, hanging: 720 }));
    }
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${paragraphs.join('\n    ')}
    <w:sectPr>
      <w:headerReference w:type="default" r:id="rId1"/>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
        <w:color w:val="000000"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`;

  const headerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr><w:jc w:val="right"/></w:pPr>
    <w:r><w:fldChar w:fldCharType="begin"/></w:r>
    <w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
    <w:r><w:fldChar w:fldCharType="separate"/></w:r>
    <w:r><w:t>1</w:t></w:r>
    <w:r><w:fldChar w:fldCharType="end"/></w:r>
  </w:p>
</w:hdr>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return createZipArchive([
    { path: '[Content_Types].xml', content: contentTypesXml },
    { path: '_rels/.rels', content: rootRelsXml },
    { path: 'word/_rels/document.xml.rels', content: docRelsXml },
    { path: 'word/styles.xml', content: stylesXml },
    { path: 'word/header1.xml', content: headerXml },
    { path: 'word/document.xml', content: documentXml },
  ]);
}
