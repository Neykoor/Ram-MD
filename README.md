# Bot Prueba Baileys

Bot de WhatsApp para probar `@neykoorz/baileys@8.0.9-rc19`.

## Requisitos

- Node.js 20 o superior
- ffmpeg instalado (video, audio, notas de voz y stickers animados)

| Sistema | Instalar ffmpeg |
|---|---|
| Termux | `pkg install nodejs ffmpeg` |
| Ubuntu / Debian | `sudo apt install ffmpeg` |
| Windows | `winget install ffmpeg` |

## Instalación

```bash
npm install
npm start
```

La primera vez, la consola pide tu número con código de país para darte el código de vinculación. Si presionas Enter sin escribirlo, muestra un QR.

`sharp` e `infinitysqlite` son opcionales. Si no se instalan en tu equipo, el bot arranca igual y solo fallan los comandos que los usan.

## Configuración (`config.json`)

| Campo | Para qué sirve |
|---|---|
| `prefijo` | Prefijo de los comandos |
| `codigoVinculacion` | Opcional, 8 letras o números para elegir tu código |
| `owners` | Números con permiso de dueño, por ejemplo `["5216640000000"]` |
| `publico` | `false`: solo dueños. `true`: cualquiera puede usar los comandos no restringidos |
| `autenticacion` | `archivos`, `unico` o `sqlite` |
| `rechazarLlamadas` | Rechaza llamadas entrantes |
| `gateway` | API HTTP local de la librería. Requiere la variable `BOT_TOKEN` |

El número del bot siempre cuenta como dueño: puedes escribir los comandos desde ese mismo WhatsApp.

Variables opcionales: `BOT_TOKEN`, `BOT_CLAVE_SQLITE`, `FFMPEG_PATH`, `LOG_LEVEL`.

## Uso

1. Escribe `.menu` para ver todos los comandos por categoría.
2. Escribe `.probar` para lanzar la prueba automática y recibir el reporte.
3. Usa `.probar internas` para probar las utilidades sin enviar mensajes de prueba.
4. Escribe `!ping` para probar el segundo router (`makeCommandRouter`).

Un ✅ significa que la librería aceptó el envío. WhatsApp puede no mostrar algunos mensajes (botones, listas, contenido enriquecido, pagos o productos) según la cuenta y la versión de la app, así que revisa cada uno en el chat.

Usa un número secundario: los clientes no oficiales pueden provocar el bloqueo de la cuenta.

## Fallos detectados en la librería

En el código de `8.0.9-rc19`, `.interactivo`, `.producto` y `.pago` responden `Invalid media type`.

La causa está en `src/Socket/messages-send.ts`: `smgss.handle` devuelve un mensaje ya armado, pero `sendMessage` lo vuelve a procesar como contenido normal. El arreglo es cambiar esta línea:

```ts
content = built as AnyMessageContent
```

por esta:

```ts
content = { ...(built as object), raw: true } as AnyMessageContent
```

Después hay que compilar y publicar la librería de nuevo.

## Fuera del bot

`SessionManager`, `TenantManager`, los adaptadores de Redis y Postgres y el almacenamiento S3 no están incluidos, porque necesitan servidores externos o varias cuentas.
