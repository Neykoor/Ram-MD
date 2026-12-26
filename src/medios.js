import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { deflateSync } from 'node:zlib'
import { resolveFfmpegPath } from 'baileys'

const ejecutar = promisify(execFile)
const cache = new Map()

const tablaCrc = Array.from({ length: 256 }, (_, indice) => {
  let valor = indice
  for (let bit = 0; bit < 8; bit++) valor = valor & 1 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1
  return valor >>> 0
})

const crc32 = datos => {
  let valor = 0xffffffff
  for (const byte of datos) valor = tablaCrc[(valor ^ byte) & 0xff] ^ (valor >>> 8)
  return (valor ^ 0xffffffff) >>> 0
}

const bloque = (tipo, datos) => {
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos])
  const salida = Buffer.alloc(cuerpo.length + 8)
  salida.writeUInt32BE(datos.length, 0)
  cuerpo.copy(salida, 4)
  salida.writeUInt32BE(crc32(cuerpo), cuerpo.length + 4)
  return salida
}

export const imagen = (tono = 0, ancho = 640, alto = 640) => {
  const clave = `png-${tono}-${ancho}-${alto}`
  if (cache.has(clave)) return cache.get(clave)
  const paletas = [
    [[18, 140, 126], [37, 211, 102]],
    [[52, 101, 164], [114, 159, 207]],
    [[164, 52, 120], [240, 128, 180]],
    [[196, 110, 20], [250, 200, 80]]
  ]
  const [oscuro, claro] = paletas[tono % paletas.length]
  const filas = Buffer.alloc((ancho * 3 + 1) * alto)
  for (let y = 0; y < alto; y++) {
    const inicio = y * (ancho * 3 + 1)
    for (let x = 0; x < ancho; x++) {
      const color = (Math.floor(x / 80) + Math.floor(y / 80)) % 2 ? claro : oscuro
      const posicion = inicio + 1 + x * 3
      filas[posicion] = color[0]
      filas[posicion + 1] = color[1]
      filas[posicion + 2] = color[2]
    }
  }
  const cabecera = Buffer.alloc(13)
  cabecera.writeUInt32BE(ancho, 0)
  cabecera.writeUInt32BE(alto, 4)
  cabecera[8] = 8
  cabecera[9] = 2
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloque('IHDR', cabecera),
    bloque('IDAT', deflateSync(filas)),
    bloque('IEND', Buffer.alloc(0))
  ])
  cache.set(clave, png)
  return png
}

export const ffmpeg = async (argumentos, extension, entrada) => {
  const binario = await resolveFfmpegPath()
  if (!binario) throw new Error('No se encontró ffmpeg. Instálalo o define FFMPEG_PATH')
  const carpeta = await mkdtemp(join(tmpdir(), 'bot-'))
  try {
    const salida = join(carpeta, `salida.${extension}`)
    let previos = []
    if (entrada) {
      const origen = join(carpeta, 'entrada')
      await writeFile(origen, entrada)
      previos = ['-i', origen]
    }
    await ejecutar(binario, ['-y', '-loglevel', 'error', ...previos, ...argumentos, salida])
    return await readFile(salida)
  } finally {
    await rm(carpeta, { recursive: true, force: true })
  }
}

const enCache = async (clave, crear) => {
  if (!cache.has(clave)) cache.set(clave, await crear())
  return cache.get(clave)
}

export const video = () =>
  enCache('mp4', () =>
    ffmpeg(
      [
        '-f', 'lavfi', '-i', 'testsrc=size=480x480:rate=24:duration=4',
        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart'
      ],
      'mp4'
    )
  )

export const audio = () =>
  enCache('mp3', () => ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=520:duration=4', '-c:a', 'libmp3lame'], 'mp3'))

export const notaVoz = () =>
  enCache('ogg', () =>
    ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', '-ac', '1', '-c:a', 'libopus'], 'ogg')
  )

export const aWebp = buffer =>
  ffmpeg(
    [
      '-vf',
      'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
      '-frames:v', '1', '-c:v', 'libwebp'
    ],
    'webp',
    buffer
  )

export const webpAnimado = () =>
  enCache('webp-animado', () =>
    ffmpeg(
      [
        '-f', 'lavfi', '-i', 'testsrc=size=512x512:rate=10:duration=3',
        '-c:v', 'libwebp', '-loop', '0', '-q:v', '50', '-an'
      ],
      'webp'
    )
  )
