import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Player } from './use-player';

// Espacio que tapa la barra de reproducción
const BAR = 80;
const MARGIN = 24;

export type Offscreen = 'above' | 'below' | null;

function offscreenSide(el: Element): Offscreen {
  const { top, bottom } = el.getBoundingClientRect();
  if (bottom < MARGIN) return 'above';
  return top > innerHeight - BAR - MARGIN ? 'below' : null;
}

// Mantiene a la vista el turno que suena. Se sigue el audio mientras ese turno esté en pantalla:
// si la persona se mueve a otra parte, deja de seguirlo hasta que vuelva (por su cuenta o con el botón).
export function useFollow(list: RefObject<HTMLElement | null>, player: Player) {
  const { activeIndex, playing, sampling } = player;
  const [offscreen, setOffscreen] = useState<Offscreen>(null);
  const following = useRef(true);
  const previous = useRef(-1);
  // Mientras dura un desplazamiento propio, los eventos de scroll no son de la persona
  const ownScrollUntil = useRef(0);

  const find = useCallback((index: number) => list.current?.querySelector(`[data-turn="${index}"]`) ?? null, [list]);

  const update = useCallback((side: Offscreen) => {
    following.current = side === null;
    setOffscreen(side);
  }, []);

  const scrollTo = useCallback(
    (index: number) => {
      const el = find(index);
      if (!el) return;
      update(null);
      const { top, bottom } = el.getBoundingClientRect();
      if (top >= MARGIN && bottom <= innerHeight - BAR) return;
      const far = Math.abs(top) > innerHeight * 2;
      const smooth = !far && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      ownScrollUntil.current = performance.now() + (smooth ? 1000 : 200);
      el.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
      // Los turnos lejanos tienen una altura estimada (content-visibility): se ajusta al maquetarlos
      if (far) requestAnimationFrame(() => requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: 'instant' })));
    },
    [find, update],
  );

  useEffect(() => {
    const last = previous.current;
    previous.current = activeIndex;
    if (activeIndex < 0) return update(null);
    const el = find(activeIndex);
    if (!el) return update('below'); // oculto por la búsqueda
    // No se mueve la página al oír una muestra de voz ni mientras se corrige un texto
    const editing = list.current?.contains(document.activeElement) && document.activeElement instanceof HTMLTextAreaElement;
    if (playing && !sampling && !editing && following.current && last >= 0) scrollTo(activeIndex);
    else update(offscreenSide(el));
  }, [activeIndex, playing, sampling, find, list, scrollTo, update]);

  useEffect(() => {
    const release = () => {
      ownScrollUntil.current = 0;
    };
    const onScroll = () => {
      if (previous.current < 0 || performance.now() < ownScrollUntil.current) return;
      const el = find(previous.current);
      if (el) update(offscreenSide(el));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', release, { passive: true });
    window.addEventListener('touchmove', release, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', release);
      window.removeEventListener('touchmove', release);
    };
  }, [find, update]);

  return { offscreen, scrollTo };
}
