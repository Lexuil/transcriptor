import { ClockIcon, HistoryIcon, LanguagesIcon, Trash2Icon, UsersIcon, WalletIcon } from 'lucide-react';
import { useState } from 'react';
import { formatCost } from '@shared/cost';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { baseName, formatDate, formatDuration, languageName } from '@/lib/format';
import type { Summary } from '@/lib/records';
import { cn } from '@/lib/utils';

type Props = { history: Summary[]; currentId?: string; disabled: boolean; onOpen: (id: string) => void; onDelete: (id: string) => Promise<void> };

export function HistorySheet({ history, currentId, disabled, onOpen, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<Summary | null>(null);
  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" disabled={disabled} aria-label="Historial">
            <HistoryIcon data-icon="inline-start" />
            <span className="max-sm:hidden">Historial</span>
          </Button>
        </SheetTrigger>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          <SheetHeader className="border-b">
            <SheetTitle>Historial</SheetTitle>
            <SheetDescription>Los textos se guardan solo en este navegador. El audio no se guarda.</SheetDescription>
          </SheetHeader>
          {history.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Todavía no hay transcripciones</EmptyTitle>
                <EmptyDescription>Cuando termines la primera, la encontrarás aquí.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4">
              {history.map((h) => (
                <HistoryCard
                  key={h.id}
                  item={h}
                  current={h.id === currentId}
                  onOpen={() => {
                    setOpen(false);
                    onOpen(h.id);
                  }}
                  onDelete={() => setDeleting(h)}
                />
              ))}
            </ul>
          )}
        </SheetContent>
      </Sheet>
      <AlertDialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar esta transcripción?</AlertDialogTitle>
            <AlertDialogDescription className="wrap-anywhere">
              Se borrará «{deleting?.fileName}» de este navegador, con los nombres y correcciones que hayas hecho. No se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Conservar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => deleting && void onDelete(deleting.id)}>
              Borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function HistoryCard({ item, current, onOpen, onDelete }: { item: Summary; current: boolean; onOpen: () => void; onDelete: () => void }) {
  const { people } = item;
  const facts = [
    { icon: ClockIcon, name: 'Duración', value: item.durationInSeconds === null ? 'No disponible' : formatDuration(item.durationInSeconds) },
    { icon: WalletIcon, name: 'Costo', value: item.mock ? 'Prueba, sin costo' : formatCost(item.cost) },
    { icon: UsersIcon, name: 'Personas', value: people.length || 'Sin separar' },
    { icon: LanguagesIcon, name: 'Idioma', value: languageName(item.language) ?? 'No disponible' },
  ];
  return (
    <li className={cn('relative rounded-xl border bg-card transition-colors focus-within:border-ring hover:border-input hover:bg-accent/40', current && 'border-primary bg-accent/60')}>
      <div className="flex items-start gap-2 p-4 pb-3">
        <div className="min-w-0 flex-1">
          {/* El área pulsable cubre toda la tarjeta, salvo el botón de borrar */}
          <button type="button" aria-current={current || undefined} onClick={onOpen} className="block max-w-full truncate text-left text-base font-semibold outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
            {baseName(item.fileName)}
          </button>
          <p className="text-muted-foreground">
            {formatDate(item.createdAt)}
            {current && <span className="font-medium text-primary"> (abierta)</span>}
          </p>
        </div>
        <Button variant="ghost" size="icon" className="relative -mt-1.5 -mr-1.5 text-muted-foreground" aria-label={`Borrar ${item.fileName}`} onClick={onDelete}>
          <Trash2Icon />
        </Button>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t px-4 py-3">
        {facts.map(({ icon: Icon, name, value }) => (
          <div key={name} className="flex items-start gap-2.5">
            <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{name}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
      {people.length > 0 && <p className="line-clamp-2 border-t px-4 py-2.5 wrap-anywhere text-muted-foreground">{people.join(', ')}</p>}
    </li>
  );
}
