import { useCallback, useEffect, useRef, useState } from 'react';
import type { Turn } from '@shared/guion';

// Un único <audio> para toda la pantalla. `time` cambia unas 4 veces por segundo: los turnos
// están memorizados y solo reciben si están activos, no el tiempo.
export function usePlayer(file: File | undefined, turns: Turn[]) {
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [failed, setFailed] = useState(false);
  // Suena solo un fragmento, para reconocer una voz
  const [sampling, setSampling] = useState(false);
  const stopAt = useRef<number | null>(null);

  useEffect(() => {
    setFailed(false);
    setPlaying(false);
    setTime(0);
    setDuration(0);
    if (!file) return setUrl(undefined);
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  const play = useCallback((from?: number, until?: number) => {
    const el = audio.current;
    if (!el) return;
    stopAt.current = until ?? null;
    setSampling(until !== undefined);
    if (from !== undefined) {
      el.currentTime = from;
      setTime(from);
    }
    el.play().catch(() => {});
  }, []);

  const pause = useCallback(() => audio.current?.pause(), []);

  const seek = useCallback((to: number) => {
    if (!audio.current) return;
    stopAt.current = null;
    setSampling(false);
    audio.current.currentTime = to;
    setTime(to);
  }, []);

  const getTime = useCallback(() => audio.current?.currentTime ?? 0, []);

  const audioProps = {
    ref: audio,
    src: url,
    preload: 'metadata',
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onError: () => setFailed(true),
    onLoadedMetadata: () => setDuration(Number.isFinite(audio.current?.duration) ? audio.current!.duration : 0),
    onTimeUpdate: () => {
      const el = audio.current!;
      setTime(el.currentTime);
      if (stopAt.current !== null && el.currentTime >= stopAt.current) {
        stopAt.current = null;
        el.pause();
      }
    },
  } as const;

  const started = playing || time > 0;
  const activeIndex = started ? lastStarted(turns, time) : -1;
  return { ready: Boolean(url) && !failed, failed, playing, sampling, duration, time, activeIndex, play, pause, seek, getTime, audioProps };
}

export type Player = ReturnType<typeof usePlayer>;

// Último turno que ya empezó (búsqueda binaria: están ordenados)
export function lastStarted(turns: Turn[], time: number): number {
  let lo = 0;
  let hi = turns.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (turns[mid].start <= time + 0.05) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}
