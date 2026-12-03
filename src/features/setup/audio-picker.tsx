import { FileAudioIcon, UploadIcon } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent, type Ref } from 'react';
import { AUDIO_EXTENSIONS, hasAudioExtension } from '@shared/api';
import { formatCost } from '@shared/cost';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { formatBytes, formatDuration } from '@/lib/format';
import { cn } from '@/lib/utils';

export const ACCEPT = ['audio/*', ...AUDIO_EXTENSIONS.map((e) => `.${e}`)].join(',');

type Props = { file: File | null; ratePerSecond: number | null; maxUploadMb: number; error: string | null; onFile: (file: File) => void; onError: (message: string) => void; ref?: Ref<HTMLButtonElement> };

export function AudioPicker({ file, ratePerSecond, maxUploadMb, error, onFile, onError, ref }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function choose(files: FileList | null) {
    const next = files?.[0];
    if (!next) return;
    if (files.length > 1) onError('Elige un solo archivo cada vez.');
    else if (!hasAudioExtension(next.name)) onError(`«${next.name}» no es una grabación compatible. Usa MP3, WAV, M4A, OGG, FLAC o MP4.`);
    else if (next.size === 0) onError(`«${next.name}» está vacío. Elige otro archivo.`);
    else if (next.size > maxUploadMb * 1024 * 1024) onError(`«${next.name}» pesa ${formatBytes(next.size)} y el máximo es ${maxUploadMb} MB. Conviértelo a MP3 o divídelo en partes.`);
    else onFile(next);
  }

  const drag = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      choose(e.dataTransfer.files);
    },
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        data-testid="audio-input"
        onChange={(e) => {
          choose(e.target.files);
          e.target.value = ''; // permite volver a elegir el mismo archivo
        }}
      />
      {file ? (
        <div {...drag} className={cn('flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5', dragging && 'border-primary bg-accent')}>
          <div className="flex items-center gap-3">
            <FileAudioIcon className="size-6 shrink-0 text-primary" aria-hidden />
            <p className="min-w-0 flex-1 truncate font-medium">{file.name}</p>
            <Button ref={ref} type="button" variant="outline" onClick={() => input.current?.click()}>
              Cambiar
            </Button>
          </div>
          <FileDetails file={file} ratePerSecond={ratePerSecond} />
        </div>
      ) : (
        <button
          {...drag}
          ref={ref}
          type="button"
          onClick={() => input.current?.click()}
          aria-describedby={error ? 'audio-error' : undefined}
          className={cn(
            'flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-input bg-card px-6 py-12 text-center outline-none transition-colors hover:border-primary hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:py-16',
            dragging && 'border-primary bg-accent',
            error && 'border-destructive',
          )}
        >
          <UploadIcon className="size-7 text-primary" aria-hidden />
          <span className="text-lg font-semibold">{dragging ? 'Suelta el archivo aquí' : 'Elige una grabación o arrástrala aquí'}</span>
          <span className="text-sm text-muted-foreground">MP3, WAV, M4A, OGG, FLAC o MP4, hasta {maxUploadMb} MB</span>
        </button>
      )}
      {error && <FieldError id="audio-error">{error}</FieldError>}
    </div>
  );
}

function FileDetails({ file, ratePerSecond }: { file: File; ratePerSecond: number | null }) {
  const [url, setUrl] = useState<string>();
  const [duration, setDuration] = useState<number | null>(null);
  const [unplayable, setUnplayable] = useState(false);

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    setDuration(null);
    setUnplayable(false);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
        {[
          ['Costo aproximado', duration !== null && ratePerSecond !== null ? formatCost(duration * ratePerSecond) : 'No disponible'],
          ['Duración', duration === null ? 'No disponible' : formatDuration(duration)],
          ['Tamaño', formatBytes(file.size)],
        ].map(([name, value]) => (
          <div key={name}>
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="text-base font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {unplayable ? (
        <p className="text-sm text-muted-foreground">Este navegador no puede reproducirlo, pero sí puedes transcribirlo.</p>
      ) : (
        url && (
          <audio
            controls
            preload="metadata"
            src={url}
            className="h-9 w-full"
            aria-label="Escuchar la grabación"
            onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
            onError={() => setUnplayable(true)}
          />
        )
      )}
    </div>
  );
}
