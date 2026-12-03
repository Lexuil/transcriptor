import { ChevronDownIcon, TriangleAlertIcon } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import type { HealthResponse } from '@shared/api';
import { MAX_SPEAKERS } from '@shared/options';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { ClientErrorCode } from '@/lib/api-client';
import { ERROR_TEXT } from '@/lib/errors';
import { AudioPicker } from './audio-picker';
import { LANGUAGES, type SetupValues } from './setup-values';

type Props = { values: SetupValues; onChange: (values: SetupValues) => void; onSubmit: () => void; error: ClientErrorCode | null; health: HealthResponse | null; ratePerSecond: number | null };

export function SetupView({ values, onChange, onSubmit, error, health, ratePerSecond }: Props) {
  const [fileError, setFileError] = useState<string | null>(null);
  const picker = useRef<HTMLButtonElement>(null);
  const set = (patch: Partial<SetupValues>) => onChange({ ...values, ...patch });
  const shownError = error ?? (health && !health.configured ? 'not_configured' : null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (values.file) return onSubmit();
    setFileError('Elige primero la grabación que quieres transcribir.');
    picker.current?.focus();
  }

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-2xl flex-col gap-10">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Pasa una conversación a texto</h1>
        <p className="max-w-prose text-lg text-pretty text-muted-foreground">Sube la grabación y obtén un texto que indica quién habla y en qué momento. Después podrás corregirlo y descargarlo.</p>
      </div>

      {shownError && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>{ERROR_TEXT[shownError].title}</AlertTitle>
          <AlertDescription>{ERROR_TEXT[shownError].description}</AlertDescription>
        </Alert>
      )}
      {health?.mock && (
        <Alert>
          <AlertTitle>Modo de prueba</AlertTitle>
          <AlertDescription>Subas lo que subas, verás siempre la misma transcripción de ejemplo. No tiene costo.</AlertDescription>
        </Alert>
      )}

      <AudioPicker
        ref={picker}
        file={values.file}
        ratePerSecond={ratePerSecond}
        maxUploadMb={health?.maxUploadMb ?? 100}
        error={fileError}
        onError={setFileError}
        onFile={(file) => {
          setFileError(null);
          set({ file });
        }}
      />

      <FieldGroup className="gap-8">
        <div className="grid gap-6 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="speakers">¿Cuántas personas hablan?</FieldLabel>
            <Select value={String(values.numSpeakers ?? 'auto')} onValueChange={(v) => set({ numSpeakers: v === 'auto' ? null : Number(v) })}>
              <SelectTrigger id="speakers" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-72">
                <SelectGroup>
                  <SelectItem value="auto">No lo sé</SelectItem>
                  {Array.from({ length: MAX_SPEAKERS }, (_, i) => (
                    <SelectItem key={i} value={String(i + 1)}>
                      {i === 0 ? '1 persona' : `${i + 1} personas`}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>{values.numSpeakers ? 'Cuenta a todas las que se oyen, aunque hablen poco.' : 'Las detectaremos por la voz.'}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="language">Idioma de la grabación</FieldLabel>
            <Select value={values.language} onValueChange={(language) => set({ language })}>
              <SelectTrigger id="language" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value="auto">Detectar automáticamente</SelectItem>
                  {LANGUAGES.map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </div>

        {values.numSpeakers && (
          <FieldSet>
            <FieldLegend variant="label">Nombres (opcional)</FieldLegend>
            <FieldDescription>Si puedes, escríbelos en el orden en que empiezan a hablar. Al terminar podrás oír cada voz y cambiarlos.</FieldDescription>
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: values.numSpeakers }, (_, i) => (
                <Input
                  key={i}
                  name={`person-${i + 1}`}
                  autoComplete="off"
                  maxLength={60}
                  aria-label={`Nombre de la persona ${i + 1}`}
                  placeholder={`Persona ${i + 1}`}
                  value={values.names[i] ?? ''}
                  onChange={(e) => {
                    const names = Array.from({ length: Math.max(values.names.length, i + 1) }, (_, j) => values.names[j] ?? '');
                    names[i] = e.target.value;
                    set({ names });
                  }}
                />
              ))}
            </div>
          </FieldSet>
        )}

        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button type="button" variant="ghost" className="group -ml-3">
              Más opciones
              <ChevronDownIcon data-icon="inline-end" className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-5 pt-4">
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor="events">Anotar risas, música y otros sonidos</FieldLabel>
                <FieldDescription>Aparecen entre corchetes, por ejemplo [risas].</FieldDescription>
              </FieldContent>
              <Switch id="events" checked={values.tagAudioEvents} onCheckedChange={(tagAudioEvents) => set({ tagAudioEvents })} />
            </Field>
            <Field orientation="horizontal" data-disabled={values.numSpeakers !== null || undefined}>
              <FieldContent>
                <FieldLabel htmlFor="similar">Las voces se parecen mucho</FieldLabel>
                <FieldDescription>
                  {values.numSpeakers ? 'Solo se puede usar si eliges «No lo sé» en el número de personas.' : 'Ayuda a no confundirlas, aunque a veces puede dividir a una persona en dos.'}
                </FieldDescription>
              </FieldContent>
              <Switch id="similar" disabled={values.numSpeakers !== null} checked={values.similarVoices && !values.numSpeakers} onCheckedChange={(similarVoices) => set({ similarVoices })} />
            </Field>
          </CollapsibleContent>
        </Collapsible>
      </FieldGroup>

      <div className="flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-sm text-sm text-pretty text-muted-foreground">El audio se envía a un servicio externo para transcribirlo. Esta aplicación no lo guarda.</p>
        <Button type="submit" size="lg">
          Transcribir
        </Button>
      </div>
    </form>
  );
}
