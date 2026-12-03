import { CaptionsIcon, ChevronDownIcon, DownloadIcon, FileTextIcon, FileTypeIcon, TextIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Spinner } from '@/components/ui/spinner';
import { downloadTranscript, UnsupportedPdfError, type ExportFormat } from '@/lib/export';
import type { TranscriptRecord } from '@/lib/records';

const FORMATS = [
  { format: 'docx', icon: FileTextIcon, name: 'Word', hint: 'Para editar y compartir' },
  { format: 'pdf', icon: FileTypeIcon, name: 'PDF', hint: 'Para leer o imprimir' },
  { format: 'txt', icon: TextIcon, name: 'Texto', hint: 'Sin formato, se abre en cualquier programa' },
  { format: 'srt', icon: CaptionsIcon, name: 'Subtítulos', hint: 'Archivo SRT para añadir a un video' },
] as const satisfies { format: ExportFormat; icon: unknown; name: string; hint: string }[];

export function DownloadMenu({ record }: { record: TranscriptRecord }) {
  const [busy, setBusy] = useState(false);
  async function download(format: ExportFormat) {
    setBusy(true);
    try {
      await downloadTranscript(record, format);
    } catch (e) {
      if (e instanceof UnsupportedPdfError) toast.error('El PDF no admite el alfabeto de este texto', { description: 'Descárgalo en Word, que sí lo admite.' });
      else toast.error('No pudimos crear el archivo', { description: 'Recarga la página y vuelve a intentarlo, o elige otro formato.' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={busy}>
          {busy ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
          Descargar
          <ChevronDownIcon data-icon="inline-end" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuGroup>
          {FORMATS.map(({ format, icon: Icon, name, hint }) => (
            <DropdownMenuItem key={format} disabled={format === 'srt' && !record.turns.length} onSelect={() => void download(format)} className="gap-3 py-2">
              <Icon />
              <span className="flex flex-col">
                <span className="font-medium">{name}</span>
                <span className="text-muted-foreground">{hint}</span>
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
