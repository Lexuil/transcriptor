import { ArrowDownIcon, ArrowUpIcon, PauseIcon, PlayIcon } from 'lucide-react';
import { fmt } from '@shared/guion';
import { Button } from '@/components/ui/button';
import type { Offscreen } from './use-follow';
import type { Player } from './use-player';

export function PlayerBar({ player, offscreen, onGoToCurrent }: { player: Player; offscreen: Offscreen; onGoToCurrent: () => void }) {
  const { playing, duration, time, play, pause, seek } = player;
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t bg-card px-4 pb-[env(safe-area-inset-bottom)] sm:-mx-6 sm:rounded-t-xl sm:border-x sm:px-6">
      {offscreen && (
        <Button onClick={onGoToCurrent} className="absolute right-4 bottom-full mb-3 rounded-full shadow-lg sm:right-6">
          {offscreen === 'above' ? <ArrowUpIcon data-icon="inline-start" /> : <ArrowDownIcon data-icon="inline-start" />}
          Ir al texto actual
        </Button>
      )}
      <div className="flex h-16 items-center gap-4">
        <Button size="icon-lg" className="rounded-full" onClick={() => (playing ? pause() : play())} aria-label={playing ? 'Pausar' : 'Reproducir'}>
          {playing ? <PauseIcon /> : <PlayIcon />}
        </Button>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={1}
          value={Math.min(time, duration || 1)}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Posición en la grabación"
          aria-valuetext={`${fmt(time)} de ${fmt(duration)}`}
          className="h-8 min-w-0 flex-1 cursor-pointer accent-primary"
        />
        <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
          <span className="text-foreground">{fmt(time)}</span> / {fmt(duration)}
        </span>
      </div>
    </div>
  );
}
