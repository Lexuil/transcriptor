import type { ClientErrorCode } from './api-client';

// Qué pasó y qué hacer, sin términos técnicos
export const ERROR_TEXT: Record<ClientErrorCode, { title: string; description: string }> = {
  invalid_file: { title: 'No pudimos usar este archivo', description: 'Elige una grabación en MP3, WAV, M4A, OGG, FLAC o MP4 que no esté vacía.' },
  invalid_options: { title: 'Hay un dato que no es válido', description: 'Revisa el número de personas y el idioma, e inténtalo de nuevo.' },
  too_large: { title: 'El archivo es demasiado grande', description: 'Conviértelo a MP3 o divídelo en partes más cortas y vuelve a intentarlo.' },
  not_configured: { title: 'El servicio aún no está configurado', description: 'Avisa a la persona que administra la aplicación: falta la clave de acceso al servicio de transcripción.' },
  auth: { title: 'El servicio rechazó el acceso', description: 'Avisa a la persona que administra la aplicación: la clave de acceso no es válida o no tiene permiso.' },
  credits: { title: 'Se agotó el saldo del servicio', description: 'Avisa a la persona que administra la aplicación para que lo recargue. Después podrás volver a intentarlo.' },
  rate_limit: { title: 'Hay demasiadas solicitudes en este momento', description: 'Espera un par de minutos y vuelve a intentarlo.' },
  timeout: { title: 'La transcripción tardó demasiado', description: 'Vuelve a intentarlo. Si la grabación es muy larga, divídela en partes.' },
  no_speech: { title: 'No encontramos voces en la grabación', description: 'Escucha el audio para comprobar que se oye a alguien hablar y que es el archivo correcto.' },
  rejected: { title: 'El servicio no pudo leer el audio', description: 'El archivo puede estar dañado. Conviértelo a MP3 y vuelve a intentarlo.' },
  provider: { title: 'El servicio de transcripción falló', description: 'No es un problema de tu archivo. Vuelve a intentarlo en unos minutos.' },
  network: { title: 'No pudimos enviar el audio', description: 'Comprueba tu conexión a internet y vuelve a intentarlo.' },
  interrupted: { title: 'Se cortó la conexión antes de terminar', description: 'Comprueba tu conexión y vuelve a intentarlo. Es posible que este intento se haya cobrado.' },
};
