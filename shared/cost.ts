// Costo real informado por AI Gateway, en USD. `null` = no informado (nunca 0 por defecto).

export function extractCost(providerMetadata: unknown): number | null {
  const raw = (providerMetadata as { gateway?: { cost?: unknown } } | undefined)?.gateway?.cost;
  // El gateway lo envía como texto ("0.0352"); se admite también número
  if (typeof raw !== 'number' && (typeof raw !== 'string' || raw.trim() === '')) return null;
  const cost = Number(raw);
  return Number.isFinite(cost) && cost >= 0 ? cost : null;
}

// Con importes menores de 1 USD, dos decimales ocultarían casi todo el valor
export function formatCost(cost: number | null): string {
  if (cost === null) return 'No disponible';
  if (cost > 0 && cost < 0.001) return 'Menos de 0,001 USD';
  const digits = cost > 0 && cost < 1 ? 3 : 2;
  return `${cost.toFixed(digits).replace('.', ',')} USD`;
}

export const sumCosts = (entries: { cost: number | null }[]) => entries.reduce((total, e) => total + (e.cost ?? 0), 0);

// Audios muy cortos pueden tener un cobro mínimo que distorsiona la tarifa
const MIN_SECONDS_FOR_RATE = 30;

// USD por segundo de la transcripción más reciente con importe conocido (la lista va de nueva a antigua).
// Se prefiere a la tarifa publicada porque lo cobrado en la práctica puede ser distinto.
export function rateFromCosts(entries: { cost: number | null; durationInSeconds: number | null }[]): number | null {
  const last = entries.find((e) => e.cost && e.durationInSeconds && e.durationInSeconds >= MIN_SECONDS_FOR_RATE);
  return last ? last.cost! / last.durationInSeconds! : null;
}

// Tarifa publicada por AI Gateway en /v1/models
export function extractListedRate(models: unknown, modelId: string): number | null {
  const list = (models as { data?: { id?: string; pricing?: { transcription_duration_cost_per_second?: unknown } }[] } | null)?.data;
  const rate = Number(Array.isArray(list) ? list.find((m) => m.id === modelId)?.pricing?.transcription_duration_cost_per_second : undefined);
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}
