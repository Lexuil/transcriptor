# Transcriptor

Convierte una grabación en un texto que indica quién habla y cuándo. Permite poner nombres, corregir, ver el costo y descargar en Word, PDF, texto o subtítulos.

## Usar en local

Requiere Node 22.18 o posterior.

```sh
npm install
cp .env.example .env   # y escribe tu AI_GATEWAY_API_KEY
npm run dev            # http://localhost:5173
```

Para probar sin clave ni costo: `npm run dev:mock` (necesita `samples/audio.raw.json`).

## Desplegar con Docker

```sh
docker build -t transcriptor .
docker run -p 8787:8787 -e AI_GATEWAY_API_KEY=... transcriptor
```

| Variable | Por defecto | |
|---|---|---|
| `AI_GATEWAY_API_KEY` | | Obligatoria para transcribir |
| `PORT` | `8787` | |
| `MAX_UPLOAD_MB` | `100` | Tamaño máximo del audio |

**La app no tiene login.** Cualquiera que pueda abrirla puede gastar el saldo de la clave: publícala detrás de tu control de acceso. Si usas un proxy, permite cuerpos de al menos `MAX_UPLOAD_MB` (en nginx, `client_max_body_size`).

## Desplegar en Dokploy

1. Apunta el DNS de tu dominio (registro A) a la IP del servidor **antes** de añadirlo en Dokploy; si no, el certificado puede no generarse.
2. Crea una aplicación y elige este repositorio y la rama `main` como origen.
3. **Build Type**: `Dockerfile`. Dockerfile Path: `Dockerfile`. Docker Context Path: `.`. Deja vacío Docker Build Stage.
4. **Environment**: `AI_GATEWAY_API_KEY=...` como variable de entorno, no como argumento de build.
5. Antes de exponerla, protege el acceso. La opción integrada es **Advanced > Security** (usuario y contraseña).
6. **Domains**: tu dominio, Container Port `8787`, HTTPS activado y Let's Encrypt. No hace falta publicar puertos en Advanced > Ports.
7. Pulsa **Deploy** y comprueba `https://tu-dominio/api/health`: debe responder `"configured":true`.

**Subidas lentas.** Traefik corta por defecto las peticiones cuyo envío tarda más de 60 segundos. Para audios grandes o conexiones lentas, amplíalo en la configuración estática de Traefik (`/etc/dokploy/traefik/traefik.yml`), sin borrar lo que ya tenga `websecure`, y reinicia Traefik:

```yaml
entryPoints:
  websecure:
    transport:
      respondingTimeouts:
        readTimeout: 1800s
```

El audio se procesa en memoria: reserva varias veces su tamaño por cada transcripción simultánea.

## Desplegar con NetBird

`docker-compose.yml` levanta la app junto a un cliente de NetBird. La app usa la red de ese cliente: no publica puertos, no necesita dominio en Dokploy y solo se alcanza dentro de tu red NetBird, en el puerto `8787` del peer.

| Variable | Por defecto | |
|---|---|---|
| `NB_SETUP_KEY` | | Obligatoria. Setup key de NetBird |
| `NB_MANAGEMENT_URL` | `https://api.netbird.io:443` | Cambia si usas NetBird propio |
| `NB_HOSTNAME` | `transcriptor` | Nombre del peer |
| `AI_GATEWAY_API_KEY` | | Obligatoria |
| `MAX_UPLOAD_MB` | `100` | |

1. En NetBird crea una **setup key reutilizable** y no efímera. La clave solo se usa en el primer arranque.
2. En Dokploy crea un servicio **Compose** con este repositorio, rama `main` y Compose Path `./docker-compose.yml`. No añadas dominios y deja desactivado *Isolated Deployment*: la app comparte la red del cliente y no admite redes propias.
3. En **Environment**, define las variables de la tabla y pulsa **Deploy**. El peer `transcriptor` debe aparecer conectado en NetBird.
4. En NetBird, **Networking > Reverse Proxy > Services > Add Service**: modo HTTP, tu subdominio, destino tipo **Peer** (`transcriptor`), protocolo `HTTP`, puerto `8787`. En **Authentication** elige SSO, contraseña o PIN: es el acceso a la app.
5. Abre `https://tu-servicio/api/health`: debe responder `"configured":true`.

**La conexión se conserva.** La identidad del peer (sus claves) vive en el volumen `netbird-state`. Mientras exista, los redespliegues reutilizan el mismo peer y su IP. Si lo borras, se registra un peer nuevo con la setup key (si sigue siendo válida) y debes cambiar el destino del servicio.

Fuera de Dokploy basta con `docker compose up -d --build` y un `.env` con esas variables.

## Datos

El historial y el costo total se guardan en el navegador de cada persona.

Más detalle para desarrollo en [AGENTS.md](AGENTS.md).
