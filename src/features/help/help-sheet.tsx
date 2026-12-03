import { CircleHelpIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

const STEPS: { title: string; items: ReactNode[] }[] = [
  {
    title: '1. Sube la grabación',
    items: [
      'Arrastra el archivo al recuadro o púlsalo para elegirlo. Sirven MP3, WAV, M4A, OGG, FLAC y MP4.',
      'Verás la duración y el costo aproximado antes de empezar. Todavía no se cobra nada.',
      'Si sabes cuántas personas hablan, indícalo y escribe sus nombres. Si no, deja «No lo sé».',
      'En «Más opciones» puedes quitar las anotaciones de risas y música, o avisar de que las voces se parecen mucho.',
    ],
  },
  {
    title: '2. Espera a que termine',
    items: [
      'Pulsa «Transcribir» y deja la pestaña abierta. Suele tardar unos minutos; mientras tanto puedes usar otras pestañas.',
      'Puedes cancelar, pero es posible que ese intento se cobre.',
    ],
  },
  {
    title: '3. Pon nombre a cada voz',
    items: [
      'En «¿Quién es quién?», pulsa el botón de reproducir de una voz para oír un fragmento y escribe su nombre.',
      'Si una persona aparece dos veces, pon el mismo nombre en las dos voces.',
      'Los bloques de color muestran cuándo habla cada persona, y la línea vertical, por dónde va el audio. Pulsa un bloque para ir a ese momento.',
    ],
  },
  {
    title: '4. Escucha y corrige',
    items: [
      'Pulsa la hora que aparece junto a un texto para escucharlo desde ahí.',
      'El texto avanza con el audio. Si te mueves a otra parte deja de seguirlo; pulsa «Ir al texto actual» para volver y que siga avanzando.',
      'Para corregir, pulsa el lápiz del texto, cámbialo y guarda. Los cambios se incluyen en las descargas.',
      'Usa el buscador para encontrar una palabra. No importan las tildes ni las mayúsculas.',
    ],
  },
  {
    title: '5. Descarga el resultado',
    items: [
      <><b>Word</b>, para editar y compartir.</>,
      <><b>PDF</b>, para leer o imprimir.</>,
      <><b>Texto</b>, para abrirlo en cualquier programa.</>,
      <><b>Subtítulos</b>, para añadirlos a un video.</>,
      'También puedes pulsar «Copiar» y pegar el texto en un correo o documento.',
    ],
  },
  {
    title: 'Costos',
    items: [
      'El aproximado se calcula con la duración y lo que costó tu última transcripción. Si aún no tienes ninguna, se usa la tarifa publicada del servicio, y el cobro final puede ser distinto.',
      'El costo real aparece en el resultado. Arriba está el total de lo transcrito en este navegador.',
      'Corregir, descargar y volver a abrir una transcripción no cuesta nada.',
    ],
  },
  {
    title: 'Historial y privacidad',
    items: [
      'Los textos se guardan solo en este navegador. Si cambias de equipo o borras los datos del navegador, no estarán: descarga los importantes.',
      'El audio se envía a un servicio externo para transcribirlo y esta aplicación no lo guarda. Para escuchar una transcripción del historial, vuelve a elegir el archivo.',
      'En un equipo compartido, borra del historial lo que no quieras que vean otras personas.',
    ],
  },
  {
    title: 'Si algo no sale bien',
    items: [
      <><b>Mezcla a dos personas:</b> vuelve a transcribir con «No lo sé» y activa «Las voces se parecen mucho».</>,
      <><b>Divide a una persona en dos:</b> pon el mismo nombre a las dos voces.</>,
      <><b>Hay palabras equivocadas:</b> elige el idioma en lugar de detectarlo. Una grabación con menos ruido también ayuda.</>,
      <><b>El archivo es demasiado grande:</b> conviértelo a MP3 o divídelo en partes.</>,
    ],
  },
];

export function HelpSheet() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" aria-label="Ayuda">
          <CircleHelpIcon data-icon="inline-start" />
          <span className="max-sm:hidden">Ayuda</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>Cómo usar el transcriptor</SheetTitle>
          <SheetDescription>De la grabación al documento, en cinco pasos.</SheetDescription>
        </SheetHeader>
        <Accordion type="multiple" defaultValue={[STEPS[0].title]} className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
          {STEPS.map(({ title, items }) => (
            <AccordionItem key={title} value={title}>
              <AccordionTrigger className="text-base">{title}</AccordionTrigger>
              <AccordionContent>
                <ul className="flex list-disc flex-col gap-2 pl-5 text-[0.9375rem] leading-relaxed marker:text-primary">
                  {items.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </SheetContent>
    </Sheet>
  );
}
