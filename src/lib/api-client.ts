import type { ErrorCode, HealthResponse, PricingResponse, TranscribeEvent, TranscriptPayload } from '@shared/api';
import type { TranscribeOptions } from '@shared/options';

export type ClientErrorCode = ErrorCode | 'network' | 'interrupted';

export class TranscribeError extends Error {
  constructor(readonly code: ClientErrorCode) {
    super(code);
  }
}

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new TranscribeError('network');
  return res.json();
}

export async function getListedRate(): Promise<number | null> {
  const res = await fetch('/api/pricing');
  return res.ok ? ((await res.json()) as PricingResponse).ratePerSecond : null;
}

// Último evento útil de la respuesta NDJSON
export function parseEvents(body: string): Exclude<TranscribeEvent, { type: 'heartbeat' }> | undefined {
  for (const line of body.split('\n').reverse()) {
    if (!line.trim()) continue;
    try {
      const event = JSON.parse(line) as TranscribeEvent;
      if (event.type === 'result' || event.type === 'error') return event;
    } catch {
      // Línea cortada o respuesta de un proxy intermedio
    }
  }
}

type Params = { file: File; options: TranscribeOptions; signal: AbortSignal; onUpload: (fraction: number) => void };

// XMLHttpRequest y no fetch: es la única forma de conocer el progreso de subida
export function transcribeFile({ file, options, signal, onUpload }: Params): Promise<TranscriptPayload> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const body = new FormData();
    body.set('audio', file);
    body.set('options', JSON.stringify(options));

    xhr.upload.onprogress = (e) => e.lengthComputable && onUpload(e.loaded / e.total);
    xhr.upload.onload = () => onUpload(1);
    xhr.onload = () => {
      const event = parseEvents(xhr.responseText);
      if (event?.type === 'result') resolve(event.transcript);
      else if (event?.type === 'error') reject(new TranscribeError(event.code));
      else reject(new TranscribeError(xhr.status === 413 ? 'too_large' : 'interrupted'));
    };
    // Si ya había empezado la respuesta, el audio se envió y la conexión se cortó después
    xhr.onerror = () => reject(new TranscribeError(xhr.responseText ? 'interrupted' : 'network'));
    xhr.onabort = () => reject(signal.reason);
    signal.addEventListener('abort', () => xhr.abort(), { once: true });

    xhr.open('POST', '/api/transcribe');
    xhr.send(body);
  });
}
