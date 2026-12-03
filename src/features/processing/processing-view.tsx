import { useEffect, useState } from 'react';
import { fmt } from '@shared/guion';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';

type Props = { fileName: string; upload: number; startedAt: number; onCancel: () => void };

export function ProcessingView({ fileName, upload, startedAt, onCancel }: Props) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const uploading = upload < 1;
  const percent = Math.floor(upload * 100);
  return (
    <div className="m-auto flex w-full max-w-md flex-col gap-8 py-12">
      <div className="flex flex-col gap-2" role="status">
        <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
          {!uploading && <Spinner className="size-5 text-primary" aria-hidden />}
          {uploading ? 'Subiendo la grabación…' : 'Transcribiendo…'}
        </h1>
        <p className="truncate text-muted-foreground">{fileName}</p>
      </div>
      {uploading ? (
        <div className="flex items-center gap-4">
          <Progress value={percent} aria-label="Progreso de la subida" className="h-2" />
          <span className="w-12 text-right tabular-nums">{percent} %</span>
        </div>
      ) : (
        <p className="text-pretty text-muted-foreground">Suele tardar unos minutos, según lo larga que sea la grabación. Puedes usar otras pestañas, pero no cierres esta.</p>
      )}
      <div className="flex items-center justify-between border-t pt-4">
        <span className="text-sm text-muted-foreground">
          Tiempo transcurrido: <span className="tabular-nums">{fmt(Math.max(0, now - startedAt) / 1000)}</span>
        </span>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">Cancelar</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Cancelar la transcripción?</AlertDialogTitle>
              <AlertDialogDescription>Se perderá el avance y es posible que este intento se cobre de todos modos. Tu archivo y los datos que escribiste se conservan.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Seguir transcribiendo</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onCancel}>
                Cancelar transcripción
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
