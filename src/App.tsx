import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { HealthResponse } from '@shared/api';
import { rateFromCosts } from '@shared/cost';
import { Header } from '@/components/header';
import { Spinner } from '@/components/ui/spinner';
import { ProcessingView } from '@/features/processing/processing-view';
import { ResultView } from '@/features/result/result-view';
import { SetupView } from '@/features/setup/setup-view';
import { emptySetup, toOptions, type SetupValues } from '@/features/setup/setup-values';
import { getHealth, getListedRate, TranscribeError, transcribeFile, type ClientErrorCode } from '@/lib/api-client';
import { addRecord, createRecord, deleteRecord, listCosts, listHistory, loadRecord, saveRecord, type CostEntry, type Summary, type TranscriptRecord } from '@/lib/records';
import { cn } from '@/lib/utils';

type View = { name: 'setup' } | { name: 'loading' } | { name: 'processing'; upload: number; startedAt: number } | { name: 'result'; record: TranscriptRecord };

const idFromHash = () => location.hash.match(/^#\/t\/([\w-]+)$/)?.[1];
const storageFailed = () => toast.error('No pudimos guardar en este navegador', { description: 'Descarga la transcripción antes de cerrar la página para no perderla.', duration: 12_000 });

export function App() {
  const [view, setView] = useState<View>(() => (idFromHash() ? { name: 'loading' } : { name: 'setup' }));
  const [setup, setSetup] = useState<SetupValues>(emptySetup);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [history, setHistory] = useState<Summary[]>([]);
  const [listedRate, setListedRate] = useState<number | null>(null);
  const [costs, setCosts] = useState<CostEntry[]>([]);
  // El audio vive solo en memoria, mientras la pestaña siga abierta
  const audioFiles = useRef(new Map<string, File>());
  const records = useRef(new Map<string, TranscriptRecord>());
  const abort = useRef<AbortController | null>(null);

  const refreshLists = useCallback(async () => {
    const [h, c] = await Promise.all([listHistory(), listCosts()]);
    setHistory(h);
    setCosts(c);
  }, []);

  useEffect(() => {
    getHealth().then(setHealth, () => {});
    getListedRate().then(setListedRate, () => {});
    refreshLists().catch(() => {});
  }, [refreshLists]);

  const showFromHash = useCallback(async () => {
    // Durante una transcripción, los botones de navegación no deben interrumpirla
    if (abort.current) return;
    const id = idFromHash();
    const record = id && (records.current.get(id) ?? (await loadRecord(id).catch(() => undefined)));
    if (id !== idFromHash()) return;
    if (record) setView({ name: 'result', record });
    else {
      if (id) {
        toast.error('Esa transcripción ya no está en este navegador');
        window.history.replaceState(null, '', location.pathname);
      }
      setView({ name: 'setup' });
    }
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    void showFromHash();
    window.addEventListener('popstate', showFromHash);
    return () => window.removeEventListener('popstate', showFromHash);
  }, [showFromHash]);

  const navigate = (id?: string) => {
    window.history.pushState(null, '', id ? `#/t/${id}` : location.pathname);
    void showFromHash();
  };

  // Soltar un archivo fuera del recuadro haría que el navegador lo abriera y se perdiera la página
  useEffect(() => {
    const prevent = (e: DragEvent) => e.preventDefault();
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', prevent);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', prevent);
    };
  }, []);

  const processing = view.name === 'processing';
  useEffect(() => {
    if (!processing) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [processing]);

  async function start() {
    const { file } = setup;
    if (!file) return;
    const controller = new AbortController();
    abort.current = controller;
    setError(null);
    setView({ name: 'processing', upload: 0, startedAt: Date.now() });
    window.scrollTo(0, 0);
    try {
      const payload = await transcribeFile({
        file,
        options: toOptions(setup),
        signal: controller.signal,
        onUpload: (upload) => setView((v) => (v.name === 'processing' ? { ...v, upload } : v)),
      });
      const record = createRecord(payload, file.name, setup.numSpeakers ? setup.names.slice(0, setup.numSpeakers) : []);
      audioFiles.current.set(record.id, file);
      records.current.set(record.id, record);
      await addRecord(record).catch(storageFailed);
      await refreshLists().catch(() => {});
      abort.current = null;
      setSetup(emptySetup);
      navigate(record.id);
    } catch (e) {
      abort.current = null;
      if (!controller.signal.aborted) setError(e instanceof TranscribeError ? e.code : 'provider');
      setView({ name: 'setup' });
    }
  }

  function updateRecord(record: TranscriptRecord) {
    records.current.set(record.id, record);
    setView({ name: 'result', record });
    saveRecord(record).then(refreshLists).catch(storageFailed);
  }

  async function removeRecord(id: string) {
    try {
      await deleteRecord(id);
    } catch {
      toast.error('No pudimos borrar la transcripción. Inténtalo de nuevo.');
      return;
    }
    records.current.delete(id);
    audioFiles.current.delete(id);
    await refreshLists().catch(() => {});
    if (idFromHash() === id) navigate();
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        onClick={(e) => {
          e.preventDefault(); // el hash identifica la transcripción abierta
          document.getElementById('contenido')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:m-2 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Ir al contenido
      </a>
      <Header
        history={history}
        costs={costs}
        currentId={view.name === 'result' ? view.record.id : undefined}
        busy={processing}
        onHome={() => navigate()}
        onOpen={navigate}
        onDelete={removeRecord}
      />
      <main id="contenido" tabIndex={-1} className={cn('mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-8 outline-none sm:px-6 sm:pt-12', view.name === 'result' ? 'lg:max-w-7xl lg:pt-8' : 'pb-16')}>
        {view.name === 'loading' && <Spinner className="m-auto size-6" aria-label="Abriendo la transcripción" />}
        {view.name === 'setup' && <SetupView values={setup} onChange={setSetup} onSubmit={start} error={error} health={health} ratePerSecond={rateFromCosts(costs) ?? listedRate} />}
        {view.name === 'processing' && <ProcessingView fileName={setup.file?.name ?? ''} upload={view.upload} startedAt={view.startedAt} onCancel={() => abort.current?.abort()} />}
        {view.name === 'result' && (
          <ResultView
            key={view.record.id}
            record={view.record}
            audioFile={audioFiles.current.get(view.record.id)}
            onAudioFile={(file) => audioFiles.current.set(view.record.id, file)}
            onChange={updateRecord}
            onNew={() => navigate()}
          />
        )}
      </main>
    </div>
  );
}
