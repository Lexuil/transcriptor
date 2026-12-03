import { PencilIcon, PlayIcon } from 'lucide-react';
import { memo, useState, type KeyboardEvent } from 'react';
import { fmt, isOnlyAudioEvents, type Turn } from '@shared/guion';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { findMatches } from '@/lib/search';
import { cn } from '@/lib/utils';

type Props = {
  turn: Turn;
  index: number;
  label?: string;
  color?: string;
  active: boolean;
  canPlay: boolean;
  query: string;
  onPlay: (from: number) => void;
  onEdit: (index: number, text: string) => void;
};

export const TurnItem = memo(function TurnItem({ turn, index, label, color, active, canPlay, query, onPlay, onEdit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const event = isOnlyAudioEvents(turn);
  const text = turn.text.trim();
  const save = () => {
    const next = draft?.trim();
    if (!next) return;
    if (next !== text) onEdit(index, next);
    setDraft(null);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') setDraft(null);
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
  };

  return (
    <li
      data-turn={index}
      aria-current={active || undefined}
      className={cn('turn group grid scroll-mt-24 scroll-mb-24 grid-cols-[5rem_1fr] gap-x-2 rounded-lg py-3 pr-2 transition-colors sm:grid-cols-[5.75rem_1fr] sm:gap-x-4', active && 'bg-accent')}
    >
      <Button
        variant="outline"
        size="sm"
        disabled={!canPlay}
        title={canPlay ? 'Escuchar desde aquí' : undefined}
        onClick={() => onPlay(turn.start)}
        aria-label={`Reproducir desde ${fmt(turn.start)}`}
        className="justify-self-end px-2 font-normal tabular-nums hover:border-primary hover:text-primary disabled:border-transparent disabled:bg-transparent disabled:opacity-100"
      >
        {canPlay && <PlayIcon data-icon="inline-start" className="size-3 fill-current text-primary" />}
        {fmt(turn.start)}
      </Button>
      <div className="min-w-0">
        <div className="flex min-h-7 items-center justify-between gap-2">
          <span className="truncate font-semibold" style={{ color }}>
            {event ? <span className="sr-only">Sonido</span> : label}
          </span>
          {draft === null && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Corregir el texto de ${fmt(turn.start)}`}
              onClick={() => setDraft(text)}
              className="text-muted-foreground focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
            >
              <PencilIcon />
            </Button>
          )}
        </div>
        {draft === null ? (
          <p className={cn('max-w-[68ch] font-reading text-[1.0625rem] leading-relaxed wrap-anywhere whitespace-pre-wrap', event && 'text-muted-foreground italic')}>
            <Highlighted text={text} query={query} />
          </p>
        ) : (
          <div className="flex flex-col gap-2 pt-1">
            <Textarea
              autoFocus
              aria-label="Texto corregido"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              className="max-w-[68ch] bg-card font-reading text-[1.0625rem] leading-relaxed md:text-[1.0625rem]"
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={!draft.trim()}>
                Guardar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Descartar
              </Button>
            </div>
          </div>
        )}
      </div>
    </li>
  );
});

function Highlighted({ text, query }: { text: string; query: string }) {
  const matches = findMatches(text, query);
  if (!matches.length) return text;
  return (
    <>
      {matches.map(([start, end], i) => (
        <span key={start}>
          {text.slice(matches[i - 1]?.[1] ?? 0, start)}
          <mark className="rounded-xs bg-highlight text-foreground">{text.slice(start, end)}</mark>
        </span>
      ))}
      {text.slice(matches.at(-1)![1])}
    </>
  );
}
