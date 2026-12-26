import { readFile, rm } from 'node:fs/promises'
import { getContentType, normalizeMessageContent, transcodeAudioToOpus } from 'baileys'
import * as medios from '../medios.js'
import { bytes, requerir } from '../utiles.js'

const descargar = async (c, tipos) => {
  requerir(c.citado, 'Responde a un archivo multimedia')
  const message = normalizeMessageContent(c.citado.message)
  const tipo = getContentType(message)
  requerir(!tipos || tipos.includes(tipo), 'El mensaje citado no es del tipo esperado')
  requerir(message?.[tipo]?.mediaKey, 'El mensaje citado no contiene multimedia')
  const buffer = await c.sock.downloadMedia({ key: c.citado.key, message })
  return { buffer, tipo, datos: message[tipo] }
}

const imagenBase = async c => {
  const citada = c.citado && normalizeMessageContent(c.citado.message)?.imageMessage
  return citada ? (await descargar(c, ['imageMessage'])).buffer : medios.imagen()
}

const sticker = async (c, buffer) => {
  try {
    return await c.sock.toSticker(buffer)
  } catch {
    return medios.aWebp(buffer)
  }
}

export const multimedia = [
  {
    nombre: 'imagen',
    desc: 'Envía una imagen',
    run: async c => c.enviar({ image: medios.imagen(), caption: 'Imagen de prueba' })
  },
  {
    nombre: 'video',
    desc: 'Envía un video',
    run: async c => c.enviar({ video: await medios.video(), caption: 'Video de prueba' })
  },
  {
    nombre: 'gif',
    desc: 'Envía un video como GIF',
    run: async c => c.enviar({ video: await medios.video(), gifPlayback: true })
  },
  {
    nombre: 'videonota',
    alias: ['ptv'],
    desc: 'Envía una nota de video',
    run: async c => c.enviar({ video: await medios.video(), ptv: true })
  },
  {
    nombre: 'audio',
    desc: 'Envía un audio',
    run: async c => c.enviar({ audio: await medios.audio(), mimetype: 'audio/mpeg' })
  },
  {
    nombre: 'notavoz',
    desc: 'Envía una nota de voz',
    run: async c =>
      c.enviar({ audio: await medios.notaVoz(), mimetype: 'audio/ogg; codecs=opus', ptt: true })
  },
  {
    nombre: 'aopus',
    desc: 'Convierte el audio citado en nota de voz',
    run: async c => {
      const { buffer } = await descargar(c, ['audioMessage', 'videoMessage'])
      const ruta = await transcodeAudioToOpus(buffer)
      try {
        await c.enviar({ audio: await readFile(ruta), mimetype: 'audio/ogg; codecs=opus', ptt: true })
      } finally {
        await rm(ruta, { force: true })
      }
    }
  },
  {
    nombre: 'documento',
    desc: 'Envía un documento',
    run: async c =>
      c.enviar({
        document: Buffer.from(`Documento de prueba\n${new Date().toISOString()}\n`),
        mimetype: 'text/plain',
        fileName: 'prueba.txt',
        caption: 'Documento de prueba'
      })
  },
  {
    nombre: 'sticker',
    alias: ['s'],
    desc: 'Sticker desde la imagen citada',
    run: async c => c.enviar({ sticker: await sticker(c, await imagenBase(c)) })
  },
  {
    nombre: 'stickeranimado',
    desc: 'Envía un sticker animado',
    run: async c => c.enviar({ sticker: await medios.webpAnimado(), isAnimated: true })
  },
  {
    nombre: 'paquete',
    desc: 'Envía un paquete de stickers',
    run: async c => {
      const stickers = []
      for (const tono of [0, 1, 2]) {
        stickers.push({ sticker: await sticker(c, medios.imagen(tono)), emojis: ['✅'] })
      }
      await c.enviar({
        stickerPack: {
          name: 'Prueba Baileys',
          publisher: c.config.nombre,
          cover: medios.imagen(3),
          stickers
        }
      })
    }
  },
  {
    nombre: 'album',
    desc: 'Envía un álbum',
    run: async c =>
      c.enviar({
        album: [
          { image: medios.imagen(1), caption: 'Uno' },
          { image: medios.imagen(2), caption: 'Dos' },
          { video: await medios.video(), caption: 'Tres' }
        ]
      })
  },
  {
    nombre: 'vista',
    desc: 'Imagen de una sola vista',
    run: async c => c.enviar({ image: medios.imagen(2), caption: 'Ver una vez', viewOnce: true })
  },
  {
    nombre: 'vistav2',
    desc: 'Video de una sola vista V2',
    run: async c => c.enviar({ video: await medios.video(), viewOnceV2: true })
  },
  {
    nombre: 'bajar',
    desc: 'Descarga el archivo citado y lo analiza',
    run: async c => {
      const { buffer, tipo, datos } = await descargar(c)
      await c.responder(`Tipo: ${tipo}\nMime: ${datos.mimetype}\nTamaño: ${bytes(buffer.length)}`)
    }
  },
  {
    nombre: 'guardar',
    desc: 'Guarda el archivo citado en disco',
    owner: true,
    run: async c => {
      const { buffer, datos } = await descargar(c)
      const extension = datos.mimetype?.split('/')[1]?.split(';')[0] || 'bin'
      const clave = `recibidos/${c.citado.key.id}.${extension}`
      await c.servicios.media.put(clave, buffer, { contentType: datos.mimetype })
      const lista = await c.servicios.media.list('recibidos/')
      await c.responder(`Guardado: ${clave}\nArchivos almacenados: ${lista.length}`)
    }
  },
  {
    nombre: 'metadata',
    desc: 'Metadatos de la imagen (sharp)',
    run: async c => {
      const datos = await c.sock.metadata(await imagenBase(c))
      await c.responder(JSON.stringify(datos, null, 2))
    }
  },
  {
    nombre: 'convertir',
    desc: 'Convierte la imagen (sharp)',
    uso: 'png | jpg | webp',
    run: async c => {
      const formato = c.args[0] || 'jpg'
      const salida = await c.sock.convert(await imagenBase(c), { to: formato })
      await c.enviar({
        document: salida,
        mimetype: `image/${formato === 'jpg' ? 'jpeg' : formato}`,
        fileName: `convertida.${formato}`
      })
    }
  },
  {
    nombre: 'comprimir',
    desc: 'Comprime la imagen (sharp)',
    run: async c => {
      const original = await imagenBase(c)
      const salida = await c.sock.compress(original, { quality: 30 })
      await c.enviar({ image: salida, caption: `${bytes(original.length)} → ${bytes(salida.length)}` })
    }
  },
  {
    nombre: 'redimensionar',
    desc: 'Redimensiona la imagen',
    uso: '[ancho] [alto]',
    run: async c => {
      const ancho = Math.min(Number(c.args[0]) || 200, 2000)
      const alto = Math.min(Number(c.args[1]) || ancho, 2000)
      await c.enviar({
        image: await c.sock.resize(await imagenBase(c), ancho, alto),
        caption: `${ancho}x${alto}`
      })
    }
  }
]
