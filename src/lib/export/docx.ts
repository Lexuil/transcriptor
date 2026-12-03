import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import type { DocumentContent } from './document';

const GRAY = '5F6B6B';

export function buildDocx({ title, details, blocks }: DocumentContent) {
  return new Document({
    title,
    creator: 'Transcriptor',
    styles: {
      default: {
        document: { run: { font: 'Calibri', size: 22 }, paragraph: { spacing: { line: 300 } } },
        heading1: { run: { font: 'Calibri', size: 36, bold: true, color: '12534A' }, paragraph: { spacing: { after: 120 } } },
      },
    },
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(title)] }),
          ...details.split('\n').map((line, i, all) => new Paragraph({ spacing: { after: i === all.length - 1 ? 360 : 0 }, children: [new TextRun({ text: line, color: GRAY, size: 20 })] })),
          ...blocks.flatMap(({ time, speaker, text }) => [
            ...(time
              ? [new Paragraph({ keepNext: true, spacing: { before: 200 }, children: [...(speaker ? [new TextRun({ text: `${speaker}  `, bold: true })] : []), new TextRun({ text: time, color: GRAY, size: 18 })] })]
              : []),
            // Los saltos de línea de una corrección manual se conservan
            new Paragraph({ children: text.split('\n').map((line, i) => new TextRun({ text: line, break: i ? 1 : 0, italics: Boolean(time && !speaker) })) }),
          ]),
        ],
      },
    ],
  });
}

export const toDocxBlob = (content: DocumentContent) => Packer.toBlob(buildDocx(content));
