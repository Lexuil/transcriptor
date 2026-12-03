import { formatGuion } from '@shared/guion';
import { baseName } from '../format';
import type { TranscriptRecord } from '../records';
import { getDocumentContent } from './document';
import { toSrt } from './srt';

export type ExportFormat = 'docx' | 'pdf' | 'txt' | 'srt';

export class UnsupportedPdfError extends Error {}

export const toPlainText = (r: TranscriptRecord) => (r.turns.length ? formatGuion(r.turns, r.names) : r.plainText);

async function toBlob(r: TranscriptRecord, format: ExportFormat): Promise<Blob> {
  switch (format) {
    // La marca BOM evita que programas antiguos de Windows muestren mal las tildes
    case 'txt':
      return new Blob(['﻿', toPlainText(r), '\n'], { type: 'text/plain;charset=utf-8' });
    case 'srt':
      return new Blob(['﻿', toSrt(r.turns, r.names)], { type: 'application/x-subrip;charset=utf-8' });
    case 'docx':
      return (await import('./docx')).toDocxBlob(getDocumentContent(r));
    case 'pdf': {
      const { canRenderPdf, toPdfBlob } = await import('./pdf');
      const content = getDocumentContent(r);
      if (!canRenderPdf(JSON.stringify(content))) throw new UnsupportedPdfError();
      return toPdfBlob(content);
    }
  }
}

export async function downloadTranscript(r: TranscriptRecord, format: ExportFormat) {
  const url = URL.createObjectURL(await toBlob(r, format));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${baseName(r.fileName)}.${format}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
