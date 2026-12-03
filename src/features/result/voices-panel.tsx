import { PauseIcon, PlayIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fmt, type Turn } from '@shared/guion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDuration } from '@/lib/format';
import { sampleTurn, type Voice } from '@/lib/people';
import type { TranscriptRecord } from '@/lib/records';
import type { Player } from './use-player';
import { VoiceLane } from './voice-lane';

const SAMPLE_SECONDS = 8;

type Props = { record: TranscriptRecord; voices: Voice[]; player: Player; onRename: (id: string, name: string) => void; onConfirm: () => void; onJump: (turn: Turn) => void };

export function VoicesPanel({ record, voices, player, onRename, onConfirm, onJump }: Props) {
  const total = record.durationInSeconds || record.turns.at(-1)?.end || 1;
  const pending = !record.namesConfirmed && record.suggestedNames.length > 0 && voices.some((v) => v.named);
  const progress = Math.min(100, (player.time / total) * 100);
  const [sampling, setSampling] = useState<string | null>(null);
  useEffect(() => {
    if (!player.playing) setSampling(null);
  }, [player.playing]);

  return (
    <section aria-labelledby="voices-title" className="@container flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="voices-title" className="text-xl font-semibold tracking-tight">
          ¿Quién es quién?
        </h2>
        <p className="max-w-prose text-pretty text-muted-foreground">
          {pending ? 'Pusimos los nombres en el orden en que empieza a hablar cada voz. Compruébalos, porque pueden estar cambiados. ' : 'Escribe el nombre de cada voz. '}
          {player.ready && 'Pulsa el botón para oír un fragmento. '}
          Si una persona aparece dos veces, ponle el mismo nombre.
        </p>
      </div>
      {pending && (
        <Button className="self-start" onClick={onConfirm}>
          Los nombres son correctos
        </Button>
      )}
      <datalist id="suggested-names">
        {[...new Set([...record.suggestedNames, ...voices.filter((v) => v.named).map((v) => v.label)])].map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <ul className="divide-y rounded-xl border bg-card">
        {voices.map((v) => {
          const active = sampling === v.id && player.playing && player.sampling;
          return (
            <li key={v.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2.5 p-3 @2xl:grid-cols-[auto_13rem_1fr_auto] @2xl:px-4">
              <Button
                variant="outline"
                size="icon"
                disabled={!player.ready}
                aria-label={active ? `Pausar la voz de ${v.label}` : `Oír la voz de ${v.label}`}
                onClick={() => {
                  if (active) return player.pause();
                  const turn = sampleTurn(v);
                  if (!turn) return;
                  player.play(turn.start, Math.min(turn.end, turn.start + SAMPLE_SECONDS));
                  setSampling(v.id);
                }}
              >
                {active ? <PauseIcon /> : <PlayIcon />}
              </Button>
              <NameInput voice={v} onRename={onRename} />
              <div className="relative @max-2xl:order-last @max-2xl:col-span-3">
                <VoiceLane voice={v} total={total} getTime={player.getTime} onJump={onJump} />
                {player.ready && <div data-testid="playhead" className="pointer-events-none absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground ring-1 ring-card" style={{ left: `${progress}%` }} />}
              </div>
              <span className="text-sm text-muted-foreground text-right tabular-nums @2xl:w-24">{formatDuration(v.seconds)}</span>
            </li>
          );
        })}
      </ul>
      <p className="-mt-1 text-sm text-pretty text-muted-foreground">
        {player.ready ? (
          <>
            La línea vertical marca por dónde va el audio (<span className="tabular-nums">{fmt(player.time)}</span>). Pulsa un bloque de color para ir a ese momento.
          </>
        ) : (
          'Pulsa un bloque de color para ir a ese texto.'
        )}
      </p>
    </section>
  );
}

function NameInput({ voice, onRename }: { voice: Voice; onRename: Props['onRename'] }) {
  const saved = voice.named ? voice.label : '';
  const [draft, setDraft] = useState(saved);
  useEffect(() => setDraft(saved), [saved]);
  return (
    <Input
      name={`voice-${voice.id}`}
      list="suggested-names"
      autoComplete="off"
      maxLength={60}
      aria-label={`Nombre de ${voice.label}`}
      placeholder={voice.label}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft.trim() !== saved && onRename(voice.id, draft.trim())}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className="border-l-4 font-medium"
      style={{ borderLeftColor: voice.color }}
    />
  );
}
