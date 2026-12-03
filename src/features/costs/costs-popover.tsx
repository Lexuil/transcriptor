import { WalletIcon } from 'lucide-react';
import { formatCost, sumCosts } from '@shared/cost';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDate, formatDuration } from '@/lib/format';
import type { CostEntry } from '@/lib/records';

export function CostsPopover({ costs }: { costs: CostEntry[] }) {
  const unknown = costs.filter((c) => c.cost === null).length;
  // Si no se conoce ningún importe, "0,00" sería engañoso
  const total = formatCost(costs.length > 0 && unknown === costs.length ? null : sumCosts(costs));
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" aria-label={`Costo total: ${total}. Ver detalle`}>
          <WalletIcon data-icon="inline-start" />
          <span className="max-sm:hidden">Costo total:</span>
          <span className="tabular-nums">{total}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm text-muted-foreground">Costo total en este navegador</h2>
          <p className="text-2xl font-semibold tabular-nums">{total}</p>
          <p className="text-sm text-muted-foreground">
            {costs.length === 0 ? 'Aún no has transcrito nada.' : costs.length === 1 ? '1 transcripción' : `${costs.length} transcripciones`}
            {unknown > 0 && ` (${unknown} sin importe informado)`}
          </p>
        </div>
        {costs.length > 0 && (
          <ul className="-mx-4 max-h-64 divide-y overflow-y-auto overscroll-contain border-y px-4">
            {costs.map((c) => (
              <li key={c.id} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate">{c.fileName}</p>
                  <p className="text-muted-foreground">
                    {formatDate(c.createdAt)}
                    {c.durationInSeconds !== null && `, ${formatDuration(c.durationInSeconds)}`}
                  </p>
                </div>
                <span className="shrink-0 tabular-nums">{formatCost(c.cost)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          No incluye lo transcrito desde otros equipos. Una transcripción cancelada o fallida puede haberse cobrado sin aparecer aquí. Borrar el historial no cambia este total.
        </p>
      </PopoverContent>
    </Popover>
  );
}
