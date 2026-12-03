import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import type { DocumentContent } from './document';

// La fuente incluida (Roboto) cubre los alfabetos latino, griego y cirílico
export const canRenderPdf = (text: string) => !/[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]/u.test(text);

export function buildPdf({ title, details, blocks }: DocumentContent): TDocumentDefinitions {
  return {
    info: { title },
    pageMargins: [64, 64, 64, 64],
    defaultStyle: { fontSize: 11, lineHeight: 1.35, color: '#1d2b2b' },
    footer: (page, pages) => ({ text: `${page} de ${pages}`, alignment: 'center', fontSize: 9, color: '#5f6b6b' }),
    content: [
      { text: title, fontSize: 20, bold: true, color: '#12534a', margin: [0, 0, 0, 6] },
      { text: details, fontSize: 10, color: '#5f6b6b', margin: [0, 0, 0, 20] },
      ...blocks.map(({ time, speaker, text }) => ({
        margin: [0, 0, 0, 10] as [number, number, number, number],
        // Evita que el nombre quede solo al final de una página
        unbreakable: text.length < 800,
        text: [
          ...(speaker ? [{ text: `${speaker}  `, bold: true }] : []),
          ...(time ? [{ text: `${time}\n`, fontSize: 9, color: '#5f6b6b' }] : []),
          { text, italics: Boolean(time && !speaker) },
        ],
      })),
    ],
  };
}

export async function toPdfBlob(content: DocumentContent): Promise<Blob> {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  pdfMake.addVirtualFileSystem(fonts);
  return pdfMake.createPdf(buildPdf(content)).getBlob();
}
