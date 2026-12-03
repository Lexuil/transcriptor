// Búsqueda sin distinguir mayúsculas ni tildes. Se normaliza carácter a carácter para que
// las posiciones coincidan con el texto original y se pueda resaltar.
const fold = (s: string) =>
  Array.from({ length: s.length }, (_, i) => s[i].normalize('NFD')[0].toLowerCase()[0] ?? s[i]).join('');

export function findMatches(text: string, query: string): [start: number, end: number][] {
  const needle = fold(query.trim().normalize('NFC'));
  if (!needle) return [];
  const haystack = fold(text);
  const out: [number, number][] = [];
  for (let i = haystack.indexOf(needle); i >= 0; i = haystack.indexOf(needle, i + needle.length)) out.push([i, i + needle.length]);
  return out;
}
