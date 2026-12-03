import { CopyIcon, HeadphonesIcon, InfoIcon, PlusIcon, SearchIcon, XIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { formatCost } from '@shared/cost';
import { isOnlyAudioEvents, type Turn } from '@shared/guion';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { ACCEPT } from '@/features/setup/audio-picker';
import { toPlainText } from '@/lib/export';
import { baseName, formatDate, formatDuration, languageName } from '@/lib/format';
import { countPeople, getVoices } from '@/lib/people';
import type { TranscriptRecord } from '@/lib/records';
import { findMatches } from '@/lib/search';
import { cn } from '@/lib/utils';
import { DownloadMenu } from './download-menu';
import { PlayerBar } from './player-bar';
import { TurnItem } from './turn-item';
import { useFollow } from './use-follow';
import { usePlayer } from './use-player';
import { VoicesPanel } from './voices-panel';

type Props = { record: TranscriptRecord; audioFile?: File; onAudioFile: (file: File) => void; onChange: (record: TranscriptRecord) => void; onNew: () => void };

export function ResultView({ record, audioFile, onAudioFile, onChange, onNew }: Props) {
  const [file, setFile] = useState(audioFile);
  const [query, setQuery] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const player = usePlayer(file, record.turns);

  const voices = useMemo(() => getVoices(record.turns, record.names), [record.turns, record.names]);
  const voiceById = useMemo(() => new Map(voices.map((v) => [v.id, v])), [voices]);
  const visible = useMemo(() => {
    const all = record.turns.map((turn, index) => ({ turn, index }));
    return query.trim() ? all.filter(({ turn }) => findMatches(turn.text, query).length) : all;
  }, [record.turns, query]);

  // Referencia al registro actual para que los turnos memorizados no cambien de props
  const latest = useRef({ record, onChange });
  latest.current = { record, onChange };
  const editTurn = useCallback((index: number, text: string) => {
    const { record: r, onChange: change } = latest.current;
    change({ ...r, turns: r.turns.map((t, i) => (i === index ? { ...t, text, edited: true } : t)) });
  }, []);

  const { offscreen, scrollTo } = useFollow(list, player);
  // Sin audio no hay turno activo: se marca el elegido en la línea de tiempo
  const [chosen, setChosen] = useState(-1);
  const highlighted = player.ready ? player.activeIndex : chosen;

  // Si la búsqueda oculta el turno hay que quitarla y esperar a que se dibuje
  const [target, setTarget] = useState<{ index: number } | null>(null);
  useEffect(() => {
    if (target) scrollTo(target.index);
  }, [target, scrollTo]);
  const goTo = useCallback((index: number) => {
    if (!list.current?.querySelector(`[data-turn="${index}"]`)) setQuery('');
    setTarget({ index });
  }, []);

  const { play, ready } = player;
  const jump = useCallback(
    (turn: Turn) => {
      const index = latest.current.record.turns.indexOf(turn);
      if (ready) play(turn.start);
      setChosen(index);
      goTo(index);
    },
    [goTo, play, ready],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(toPlainText(record));
      toast.success('Texto copiado');
    } catch {
      toast.error('El navegador no permitió copiar', { description: 'Descarga el texto en su lugar.' });
    }
  }

  const people = countPeople(voices);
  const facts = [
    ['Costo', record.mock ? 'Prueba, sin costo' : formatCost(record.cost)],
    ['Duración', record.durationInSeconds === null ? null : formatDuration(record.durationInSeconds)],
    ['Personas', people || null],
    ['Idioma', languageName(record.language)],
    ['Fecha', formatDate(record.createdAt)],
  ].filter(([, value]) => value !== null);

  return (
    <div className={cn('flex flex-1 flex-col gap-10 lg:gap-8', !player.ready && 'pb-16')}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <h1 className="text-3xl font-semibold tracking-tight wrap-anywhere">{baseName(record.fileName)}</h1>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" onClick={onNew}>
              <PlusIcon data-icon="inline-start" />
              Nueva
            </Button>
            <Button variant="outline" onClick={copy}>
              <CopyIcon data-icon="inline-start" />
              Copiar
            </Button>
            <DownloadMenu record={record} />
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt className="text-sm text-muted-foreground">{name}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {!file && record.turns.length > 0 && (
        <AttachAudio
          expected={record.fileName}
          onFile={(f) => {
            setFile(f);
            onAudioFile(f);
          }}
        />
      )}
      {player.failed && (
        <Alert>
          <InfoIcon />
          <AlertTitle>Este navegador no puede reproducir el audio</AlertTitle>
          <AlertDescription>Puedes leer, corregir y descargar la transcripción igualmente.</AlertDescription>
        </Alert>
      )}

      {record.turns.length > 0 ? (
        <div className={cn('above-player grid gap-10', voices.length > 0 && 'lg:grid-cols-[minmax(22rem,2fr)_3fr] lg:items-start xl:gap-14')}>
          {voices.length > 0 && (
            // En pantallas grandes queda fijo mientras se recorre el texto; el relleno evita recortar el foco
            <div className="min-w-0 lg:sticky lg:top-4 lg:-m-2 lg:max-h-[calc(100dvh-6.5rem)] lg:overflow-y-auto lg:overscroll-contain lg:p-2">
            <VoicesPanel
              record={record}
              voices={voices}
              player={player}
              onRename={(id, name) => onChange({ ...record, names: { ...record.names, [id]: name } })}
              onConfirm={() => onChange({ ...record, namesConfirmed: true })}
              onJump={jump}
            />
            </div>
          )}
          <section aria-labelledby="transcript-title" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 id="transcript-title" className="text-xl font-semibold tracking-tight">
                Transcripción
              </h2>
              <InputGroup className="bg-card sm:w-72">
                <InputGroupAddon>
                  <SearchIcon />
                </InputGroupAddon>
                <InputGroupInput type="text" role="searchbox" name="search" autoComplete="off" aria-label="Buscar en la transcripción" placeholder="Buscar una palabra…" value={query} onChange={(e) => setQuery(e.target.value)} />
                {query && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton size="icon-xs" aria-label="Borrar la búsqueda" onClick={() => setQuery('')}>
                      <XIcon />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
            </div>
            <p role="status" className="text-sm text-muted-foreground empty:hidden">
              {query.trim() && (visible.length === 0 ? `Nadie dice «${query.trim()}». Prueba con otra palabra.` : visible.length === 1 ? 'Aparece en 1 intervención' : `Aparece en ${visible.length} intervenciones`)}
            </p>
            <ol ref={list} className="flex flex-col gap-1">
              {visible.map(({ turn, index }) => {
                const voice = isOnlyAudioEvents(turn) ? undefined : voiceById.get(turn.speaker);
                return (
                  <TurnItem
                    key={index}
                    turn={turn}
                    index={index}
                    label={voice?.label}
                    color={voice?.color}
                    active={index === highlighted}
                    canPlay={player.ready}
                    query={query}
                    onPlay={player.play}
                    onEdit={editTurn}
                  />
                );
              })}
            </ol>
          </section>
        </div>
      ) : (
        <section className="flex flex-col gap-6">
          <Alert>
            <InfoIcon />
            <AlertTitle>No pudimos separar a las personas que hablan</AlertTitle>
            <AlertDescription>Este es el texto completo, sin nombres ni tiempos.</AlertDescription>
          </Alert>
          <p className="max-w-[68ch] font-reading text-[1.0625rem] leading-relaxed whitespace-pre-wrap">{record.plainText}</p>
        </section>
      )}

      {file && <audio {...player.audioProps} />}
      {player.ready && <PlayerBar player={player} offscreen={offscreen} onGoToCurrent={() => goTo(player.activeIndex)} />}
    </div>
  );
}

function AttachAudio({ expected, onFile }: { expected: string; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <Alert className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <AlertTitle>El audio no se guarda</AlertTitle>
        <AlertDescription className="wrap-anywhere">Para escucharlo junto al texto, vuelve a elegir «{expected}».</AlertDescription>
      </div>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" data-testid="attach-input" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      <Button variant="outline" onClick={() => input.current?.click()}>
        <HeadphonesIcon data-icon="inline-start" />
        Elegir audio
      </Button>
    </Alert>
  );
}
