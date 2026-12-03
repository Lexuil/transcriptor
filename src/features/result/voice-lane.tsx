import { memo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { fmt, type Turn } from '@shared/guion';
import type { Voice } from '@/lib/people';

const WIDTH = 1000;

type Props = { voice: Voice; total: number; getTime: () => number; onJump: (turn: Turn) => void };

// En qué momentos habla una voz. Los bloques pueden medir un par de píxeles, así que se elige
// el más cercano al puntero en vez de exigir acertar.
export const VoiceLane = memo(function VoiceLane({ voice, total, getTime, onJump }: Props) {
  const [hovered, setHovered] = useState<Turn | null>(null);
  const { turns } = voice;

  function nearest(e: MouseEvent<HTMLElement>): Turn | undefined {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const t = ((e.clientX - left) / width) * total;
    const distance = (turn: Turn) => Math.max(turn.start - t, t - turn.end, 0);
    return turns.reduce<Turn | undefined>((best, turn) => (!best || distance(turn) < distance(best) ? turn : best), undefined);
  }

  function step(direction: 1 | -1) {
    const now = getTime();
    const next = direction === 1 ? turns.find((t) => t.start > now + 0.1) : turns.findLast((t) => t.start < now - 1);
    if (next) onJump(next);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  }

  return (
    <button
      type="button"
      aria-label={`Momentos en que habla ${voice.label}. Usa las flechas izquierda y derecha para ir de uno a otro`}
      className="relative block h-6 w-full cursor-pointer rounded-sm bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      onMouseMove={(e) => setHovered(nearest(e) ?? null)}
      onMouseLeave={() => setHovered(null)}
      onKeyDown={onKeyDown}
      onClick={(e) => {
        // detail 0 = activado con el teclado, sin posición
        const turn = e.detail === 0 ? undefined : nearest(e);
        if (turn) onJump(turn);
        else step(1);
      }}
    >
      <svg viewBox={`0 0 ${WIDTH} 10`} preserveAspectRatio="none" className="size-full rounded-sm" aria-hidden>
        {turns.map((t, i) => (
          <rect
            key={i}
            x={(t.start / total) * WIDTH}
            width={Math.max(3, ((t.end - t.start) / total) * WIDTH)}
            height={10}
            fill={voice.color}
            opacity={hovered && hovered !== t ? 0.45 : 1}
          />
        ))}
      </svg>
      {hovered && (
        <span
          className="pointer-events-none absolute bottom-full z-10 mb-1 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background tabular-nums"
          style={{ left: `clamp(2rem, ${((hovered.start + hovered.end) / 2 / total) * 100}%, calc(100% - 2rem))` }}
        >
          Ir a {fmt(hovered.start)}
        </span>
      )}
    </button>
  );
});
