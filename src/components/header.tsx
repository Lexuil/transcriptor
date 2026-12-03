import { MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { CostsPopover } from '@/features/costs/costs-popover';
import { HelpSheet } from '@/features/help/help-sheet';
import { HistorySheet } from '@/features/history/history-sheet';
import type { CostEntry, Summary } from '@/lib/records';

type Props = {
  history: Summary[];
  costs: CostEntry[];
  currentId?: string;
  busy: boolean;
  onHome: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
};

export function Header({ history, costs, currentId, busy, onHome, onOpen, onDelete }: Props) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-1 px-4 sm:px-6">
        <button type="button" onClick={onHome} disabled={busy} className="mr-auto flex items-center gap-2.5 rounded-md font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <img src="/favicon.svg" alt="" width={26} height={26} />
          <span className="max-sm:sr-only">Transcriptor</span>
        </button>
        <CostsPopover costs={costs} />
        <HistorySheet history={history} currentId={currentId} disabled={busy} onOpen={onOpen} onDelete={onDelete} />
        <HelpSheet />
        <Button variant="ghost" size="icon" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Usar tema claro' : 'Usar tema oscuro'}>
          {dark ? <SunIcon /> : <MoonIcon />}
        </Button>
      </div>
    </header>
  );
}
