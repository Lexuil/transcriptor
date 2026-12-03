import { extractListedRate } from '../shared/cost.ts';
import { MODEL_ID } from '../shared/options.ts';

const DAY_MS = 24 * 60 * 60_000;
const RETRY_MS = 60_000;

let cache: { rate: number | null; expires: number } | undefined;

// Lista pública de modelos: no necesita clave. Si falla, la web simplemente no muestra el aproximado.
export async function getListedRate(): Promise<number | null> {
  if (cache && cache.expires > Date.now()) return cache.rate;
  let rate: number | null = null;
  try {
    const res = await fetch('https://ai-gateway.vercel.sh/v1/models', { signal: AbortSignal.timeout(8000) });
    if (res.ok) rate = extractListedRate(await res.json(), MODEL_ID);
  } catch {
    // Se reintenta pasado RETRY_MS
  }
  rate ??= cache?.rate ?? null;
  cache = { rate, expires: Date.now() + (rate === null ? RETRY_MS : DAY_MS) };
  return rate;
}
