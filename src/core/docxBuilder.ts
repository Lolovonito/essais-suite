import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Header,
  ImageRun,
  LineRuleType,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from 'docx';
import {
  buildEssaiRenderModel,
  serializeEssaiDocument,
  type EssaiDocument,
  type EssaiLayoutSpec,
} from './essaiFormat.ts';
import { groupFiguresByAnchor, normalizeFigureLayout } from './figureLayout.ts';
import { ensureDocxCompatibleImageDataUrl } from './imageCompression.ts';
import type { EssayFigure, EssayProject, EssayTable, UserProfile } from './types.ts';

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

export function buildApa7DocxBytes(
  project: EssayProject,
  options?: { institutionalProfile?: UserProfile | null }
): Uint8Array {
  const model = buildEssaiRenderModel(serializeEssaiDocument(project), options);
  const { layout } = model;
  const inToTwips = (inches: number) => Math.round(inches * 1440);
  const indentTwips = inToTwips(layout.indentIn);
  const paragraphs: string[] = [];

  if (model.usesInstitutionalCover) {
    if (model.coverHeaderLines[0]) {
      paragraphs.push(
        wParagraph(wRun(model.coverHeaderLines[0].toUpperCase(), { bold: true }), {
          align: 'center',
          before: inToTwips(0.45),
        })
      );
    }
    for (const line of model.coverHeaderLines.slice(1)) {
      paragraphs.push(wParagraph(wRun(line), { align: 'center' }));
    }
    if (model.coverDocumentLabel) {
      paragraphs.push(
        wParagraph(wRun(model.coverDocumentLabel.toUpperCase()), {
          align: 'center',
          before: inToTwips(0.7),
          after: 80,
        })
      );
    }
    paragraphs.push(
      wParagraph(wRun(model.fullTitle, { bold: true }), {
        align: 'center',
        before: model.coverDocumentLabel ? 0 : inToTwips(0.75),
        after: inToTwips(0.75),
      })
    );
    for (const entry of model.coverMetaEntries) {
      paragraphs.push(
        wParagraph(`${wRun(`${entry.label}: `, { bold: true })}${wRun(entry.value)}`, {
          align: 'center',
          after: 40,
        })
      );
    }
    if (model.coverDateLine) {
      paragraphs.push(
        wParagraph(wRun(model.coverDateLine), {
          align: 'center',
          before: inToTwips(0.85),
        })
      );
    }
  } else {
    paragraphs.push(
      wParagraph(wRun(model.fullTitle, { bold: true }), {
        align: 'center',
        before: inToTwips(layout.coverTopOffsetIn),
        after: inToTwips(layout.coverTitleGapIn),
      })
    );
    for (const line of model.coverLines) {
      paragraphs.push(wParagraph(wRun(line), { align: 'center' }));
    }
  }

  if (model.abstractText) {
    paragraphs.push(
      wParagraph(wRun(model.abstractHeading ?? 'Resumen', { bold: true }), {
        align: 'center',
        pageBreakBefore: true,
      })
    );
    paragraphs.push(wParagraph(wRun(model.abstractText)));
  }

  paragraphs.push(
    wParagraph(wRun(model.fullTitle, { bold: true }), { align: 'center', pageBreakBefore: true })
  );

  for (const para of model.paragraphs) {
    if (para.isHeading) {
      paragraphs.push(
        wParagraph(wRun(para.text, { bold: true }), {
          align: para.headingLevel === 2 ? 'left' : 'center',
          before: 240,
        })
      );
    } else if (para.isBlockQuote) {
      paragraphs.push(wParagraph(wRun(para.text), { left: indentTwips }));
    } else {
      paragraphs.push(wParagraph(wRun(para.text), { firstLine: indentTwips }));
    }
  }

  if (model.useApaBibliography && model.references.length > 0) {
    paragraphs.push(
      wParagraph(wRun('Referencias', { bold: true }), {
        align: 'center',
        pageBreakBefore: true,
      })
    );
    for (const r of model.references) {
      const runs = [
        wRun(`${r.authorsAndYear} `),
        wRun(r.title, { italic: r.italicTitle }),
        r.venueItalic ? wRun(` ${r.venueItalic}`, { italic: true }) : '',
        r.venueRest ? wRun(r.venueRest) : '',
        r.url ? wRun(` ${r.url}`) : '',
      ]
        .filter(Boolean)
        .join('');
      paragraphs.push(wParagraph(runs, { left: indentTwips, hanging: indentTwips }));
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

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hexNoHash(color: string): string {
  return color.replace(/^#/, '').toUpperCase();
}

function buildApaTableBlock(tableData: EssayTable, layout: EssaiLayoutSpec): Array<Paragraph | Table> {
  const lineTwips = Math.round(layout.lineHeight * 240);
  const ruleHex = hexNoHash(layout.colors.rule);
  const out: Array<Paragraph | Table> = [];
  out.push(
    new Paragraph({
      spacing: { before: 240, after: 0, line: lineTwips, lineRule: LineRuleType.AUTO },
      children: [new TextRun({ text: `Tabla ${tableData.number}`, bold: true })],
    })
  );
  out.push(
    new Paragraph({
      spacing: { before: 0, after: 120, line: lineTwips, lineRule: LineRuleType.AUTO },
      children: [new TextRun({ text: tableData.title, italics: true })],
    })
  );

  const noneBorder = { style: BorderStyle.NONE, size: 0, color: 'auto' };
  const ruleBorder = { style: BorderStyle.SINGLE, size: 6, color: ruleHex };

  const headerRow = new TableRow({
    tableHeader: true,
    children: tableData.headers.map(
      (hdr) =>
        new TableCell({
          borders: {
            top: ruleBorder,
            bottom: ruleBorder,
            left: noneBorder,
            right: noneBorder,
          },
          children: [
            new Paragraph({
              spacing: { before: 60, after: 60, line: 360, lineRule: LineRuleType.AUTO },
              children: [new TextRun({ text: hdr, bold: true })],
            }),
          ],
        })
    ),
  });

  const bodyRows = tableData.rows.map((row, rIdx) => {
    const isLast = rIdx === tableData.rows.length - 1;
    return new TableRow({
      children: tableData.headers.map(
        (_, cIdx) =>
          new TableCell({
            borders: {
              top: noneBorder,
              bottom: isLast ? ruleBorder : noneBorder,
              left: noneBorder,
              right: noneBorder,
            },
            children: [
              new Paragraph({
                spacing: { before: 60, after: 60, line: 360, lineRule: LineRuleType.AUTO },
                children: [new TextRun({ text: row[cIdx] ?? '' })],
              }),
            ],
          })
      ),
    });
  });

  out.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: ruleBorder,
        bottom: ruleBorder,
        left: noneBorder,
        right: noneBorder,
        insideHorizontal: noneBorder,
        insideVertical: noneBorder,
      },
      rows: [headerRow, ...bodyRows],
    })
  );

  if (tableData.note.trim()) {
    out.push(
      new Paragraph({
        spacing: { before: 120, after: 240, line: lineTwips, lineRule: LineRuleType.AUTO },
        children: [
          new TextRun({ text: 'Nota. ', italics: true }),
          new TextRun({ text: tableData.note.trim() }),
        ],
      })
    );
  }

  return out;
}

function buildApaFigureBlock(figureData: EssayFigure, layout: EssaiLayoutSpec): Paragraph[] {
  const lineTwips = Math.round(layout.lineHeight * 240);
  const norm = normalizeFigureLayout(figureData);
  const paraAlign =
    norm.layout === 'left' || norm.layout === 'float-left'
      ? AlignmentType.LEFT
      : norm.layout === 'right' || norm.layout === 'float-right'
        ? AlignmentType.RIGHT
        : AlignmentType.CENTER;

  const out: Paragraph[] = [];
  out.push(
    new Paragraph({
      alignment: paraAlign,
      spacing: { before: 240, after: 0, line: lineTwips, lineRule: LineRuleType.AUTO },
      children: [new TextRun({ text: `Figura ${figureData.number}`, bold: true })],
    })
  );
  out.push(
    new Paragraph({
      alignment: paraAlign,
      spacing: { before: 0, after: 120, line: lineTwips, lineRule: LineRuleType.AUTO },
      children: [new TextRun({ text: figureData.title, italics: true })],
    })
  );

  if (figureData.pngDataUrl) {
    const imgBytes = dataUrlToUint8Array(figureData.pngDataUrl);
    const imgType: 'png' | 'jpg' =
      figureData.pngDataUrl.startsWith('data:image/jpeg') ||
      figureData.pngDataUrl.startsWith('data:image/jpg')
        ? 'jpg'
        : 'png';
    const fullMaxW = Math.round(layout.figureMaxWidthIn * 96);
    const scaledMaxW = Math.max(96, Math.round(fullMaxW * (norm.widthPercent / 100)));
    const natW = figureData.width && figureData.width > 0 ? figureData.width : scaledMaxW;
    const natH = figureData.height && figureData.height > 0 ? figureData.height : Math.round(scaledMaxW * 0.6);
    const targetW = Math.min(fullMaxW, scaledMaxW);
    const targetH = Math.max(24, Math.round((natH / natW) * targetW));

    out.push(
      new Paragraph({
        alignment: paraAlign,
        spacing: { before: 120, after: 120 },
        children: [
          new ImageRun({
            type: imgType,
            data: imgBytes,
            transformation: { width: targetW, height: targetH },
          }),
        ],
      })
    );
  }

  if (figureData.note.trim()) {
    out.push(
      new Paragraph({
        alignment: paraAlign,
        spacing: { before: 120, after: 240, line: lineTwips, lineRule: LineRuleType.AUTO },
        children: [
          new TextRun({ text: 'Nota. ', italics: true }),
          new TextRun({ text: figureData.note.trim() }),
        ],
      })
    );
  }

  return out;
}

/**
 * Genera el documento Word APA 7 (.docx) directamente a partir de un archivo estándar `.essai`,
 * compartiendo exactamente la misma geometría, tipografía, colores, imágenes y disposición
 * que la vista previa web y la exportación PDF.
 */
export async function buildApa7DocxFromEssai(
  essaiDoc: EssaiDocument,
  options?: { institutionalProfile?: UserProfile | null }
): Promise<Uint8Array> {
  const model = buildEssaiRenderModel(essaiDoc, options);
  const { layout } = model;
  const inToTwips = (inches: number) => Math.round(inches * 1440);
  const lineTwips = Math.round(layout.lineHeight * 240);
  const indentTwips = inToTwips(layout.indentIn);
  const doubleSpace = { before: 0, after: 0, line: lineTwips, lineRule: LineRuleType.AUTO };
  const linkHex = hexNoHash(layout.colors.link);
  const inkHex = hexNoHash(layout.colors.ink);

  const children: Array<Paragraph | Table> = [];

  // Página 1: Portada APA 7 (con escudo institucional opcional centrado)
  if (model.coverLogoDataUrl) {
    try {
      const compat = await ensureDocxCompatibleImageDataUrl(model.coverLogoDataUrl);
      const logoBytes = dataUrlToUint8Array(compat.dataUrl);
      const natW = model.coverLogoWidth && model.coverLogoWidth > 0 ? model.coverLogoWidth : 120;
      const natH = model.coverLogoHeight && model.coverLogoHeight > 0 ? model.coverLogoHeight : 120;
      const maxLogoPx = 104;
      const logoScale = Math.min(1, maxLogoPx / Math.max(natW, natH));
      const targetW = Math.max(32, Math.round(natW * logoScale));
      const targetH = Math.max(32, Math.round(natH * logoScale));

      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: inToTwips(0.15), after: inToTwips(0.18) },
          children: [
            new ImageRun({
              type: compat.type,
              data: logoBytes,
              transformation: { width: targetW, height: targetH },
            }),
          ],
        })
      );
    } catch {
      // Si el logo no se puede decodificar, continúa con portada textual APA 7 limpia
    }
  }

  if (model.usesInstitutionalCover) {
    if (model.coverHeaderLines[0]) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40, line: 340, lineRule: LineRuleType.AUTO },
          children: [
            new TextRun({
              text: model.coverHeaderLines[0].toUpperCase(),
              bold: true,
              size: 26,
            }),
          ],
        })
      );
    }
    for (const line of model.coverHeaderLines.slice(1)) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40, line: 340, lineRule: LineRuleType.AUTO },
          children: [new TextRun({ text: line, size: 24 })],
        })
      );
    }
    if (model.coverDocumentLabel) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: inToTwips(0.7), after: 80, line: 320, lineRule: LineRuleType.AUTO },
          children: [
            new TextRun({
              text: model.coverDocumentLabel.toUpperCase(),
              size: 22,
            }),
          ],
        })
      );
    }
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: {
          before: model.coverDocumentLabel ? 0 : inToTwips(0.75),
          after: inToTwips(0.75),
          line: 360,
          lineRule: LineRuleType.AUTO,
        },
        children: [new TextRun({ text: model.fullTitle, bold: true, size: 28 })],
      })
    );
    for (const entry of model.coverMetaEntries) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 40, line: 380, lineRule: LineRuleType.AUTO },
          children: [
            new TextRun({ text: `${entry.label}: `, bold: true }),
            new TextRun({ text: entry.value }),
          ],
        })
      );
    }
    if (model.coverDateLine) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: inToTwips(0.85), after: 0, line: 360, lineRule: LineRuleType.AUTO },
          children: [new TextRun({ text: model.coverDateLine })],
        })
      );
    }
  } else {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: {
          before: inToTwips(model.coverLogoDataUrl ? 0.25 : layout.coverTopOffsetIn),
          after: inToTwips(layout.coverTitleGapIn),
          line: lineTwips,
          lineRule: LineRuleType.AUTO,
        },
        children: [new TextRun({ text: model.fullTitle, bold: true })],
      })
    );

    for (const line of model.coverLines) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: doubleSpace,
          children: [new TextRun({ text: line })],
        })
      );
    }
  }

  // Página opcional de Resumen / Abstract APA 7 (Tesis / Tesina)
  if (model.abstractText) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: doubleSpace,
        children: [
          new PageBreak(),
          new TextRun({ text: model.abstractHeading ?? 'Resumen', bold: true }),
        ],
      })
    );
    children.push(
      new Paragraph({
        spacing: doubleSpace,
        children: [new TextRun({ text: model.abstractText })],
      })
    );
  }

  // Cuerpo del documento
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: doubleSpace,
      children: [new PageBreak(), new TextRun({ text: model.fullTitle, bold: true })],
    })
  );

  const validBlockIds = new Set(model.blockOrder);
  const figuresByAnchor = groupFiguresByAnchor(model.figures, validBlockIds);

  for (const blockId of model.blockOrder) {
    const blockParas = model.paragraphs.filter((p) => p.blockId === blockId);
    for (const para of blockParas) {
      if (para.isHeading) {
        children.push(
          new Paragraph({
            alignment: para.headingLevel === 2 ? AlignmentType.LEFT : AlignmentType.CENTER,
            spacing: { before: 240, after: 0, line: lineTwips, lineRule: LineRuleType.AUTO },
            children: [new TextRun({ text: para.text, bold: true })],
          })
        );
      } else {
        children.push(
          new Paragraph({
            spacing: doubleSpace,
            indent: para.isBlockQuote ? { left: indentTwips } : { firstLine: indentTwips },
            children: [new TextRun({ text: para.text })],
          })
        );
      }
    }

    for (const fig of figuresByAnchor.get(blockId) ?? []) {
      children.push(...buildApaFigureBlock(fig, layout));
    }
  }

  // Figuras al final y Tablas APA 7
  for (const fig of figuresByAnchor.get('end') ?? []) {
    children.push(...buildApaFigureBlock(fig, layout));
  }
  for (const tbl of model.tables) {
    children.push(...buildApaTableBlock(tbl, layout));
  }

  // Página final: Referencias APA 7 (con enlaces clicables idénticos en color y subrayado a Web/PDF)
  if (model.useApaBibliography && model.references.length > 0) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: doubleSpace,
        children: [new PageBreak(), new TextRun({ text: 'Referencias', bold: true })],
      })
    );

    for (const r of model.references) {
      const runs: Array<TextRun | ExternalHyperlink> = [
        new TextRun({ text: `${r.authorsAndYear} ` }),
        new TextRun({ text: r.title, italics: r.italicTitle }),
      ];
      if (r.venueItalic) runs.push(new TextRun({ text: ` ${r.venueItalic}`, italics: true }));
      if (r.venueRest) runs.push(new TextRun({ text: r.venueRest }));
      if (r.url) {
        runs.push(new TextRun({ text: ' ' }));
        runs.push(
          new ExternalHyperlink({
            link: r.url,
            children: [
              new TextRun({
                text: r.url,
                color: linkHex,
                underline: { type: UnderlineType.SINGLE, color: linkHex },
              }),
            ],
          })
        );
      }

      children.push(
        new Paragraph({
          spacing: doubleSpace,
          indent: { left: indentTwips, hanging: indentTwips },
          children: runs,
        })
      );
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: layout.fontFamily,
            size: Math.round(layout.fontSizePt * 2),
            color: inkHex,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: inToTwips(layout.widthIn),
              height: inToTwips(layout.heightIn),
            },
            margin: {
              top: inToTwips(layout.marginsIn.top),
              right: inToTwips(layout.marginsIn.right),
              bottom: inToTwips(layout.marginsIn.bottom),
              left: inToTwips(layout.marginsIn.left),
              header: inToTwips(layout.headerOffsetIn),
              footer: inToTwips(layout.headerOffsetIn),
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ children: [PageNumber.CURRENT] })],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.pack(doc, 'uint8array');
}

/** Alias retrocompatible: construye primero el `.essai` y luego genera el `.docx`. */
export async function buildApa7DocxWithLibrary(
  project: EssayProject,
  options?: { institutionalProfile?: UserProfile | null }
): Promise<Uint8Array> {
  return buildApa7DocxFromEssai(serializeEssaiDocument(project), options);
}
