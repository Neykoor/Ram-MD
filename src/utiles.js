import { areJidsSameUser, getContentType, jidNormalizedUser } from 'baileys'

export const dormir = ms => new Promise(resolver => setTimeout(resolver, ms))

export const soloDigitos = valor => String(valor ?? '').replace(/\D/g, '')

export const numeroAJid = valor => {
  const numero = soloDigitos(valor)
  return numero.length >= 7 ? `${numero}@s.whatsapp.net` : null
}

export const arroba = jid => `@${String(jid).split('@')[0].split(':')[0]}`

export class ErrorUso extends Error {}

export const requerir = (valor, mensaje) => {
  if (!valor) throw new ErrorUso(mensaje)
  return valor
}

export const idsPropios = sock =>
  [sock.user?.id, sock.user?.lid].filter(Boolean).map(jid => jidNormalizedUser(jid))

export const extraerTexto = contenido => {
  if (!contenido) return ''
  const respuesta = contenido.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
  if (respuesta) {
    try {
      const { id } = JSON.parse(respuesta)
      if (id) return id
    } catch {
      return ''
    }
  }
  return (
    contenido.conversation ||
    contenido.extendedTextMessage?.text ||
    contenido.imageMessage?.caption ||
    contenido.videoMessage?.caption ||
    contenido.documentMessage?.caption ||
    contenido.buttonsResponseMessage?.selectedButtonId ||
    contenido.templateButtonReplyMessage?.selectedId ||
    contenido.listResponseMessage?.singleSelectReply?.selectedRowId ||
    ''
  )
}

export const obtenerCitado = (mensaje, propios) => {
  const tipo = getContentType(mensaje.message)
  const info = mensaje.message?.[tipo]?.contextInfo
  if (!info?.quotedMessage) return null
  const participante = info.participant
  const chat = mensaje.key.remoteJid
  const key = {
    remoteJid: chat,
    id: info.stanzaId,
    fromMe: propios.some(propio => areJidsSameUser(propio, participante))
  }
  if (chat.endsWith('@g.us')) key.participant = participante
  return { key, message: info.quotedMessage, participante }
}

export const separar = texto =>
  String(texto || '')
    .split('|')
    .map(parte => parte.trim())
    .filter(Boolean)

export const bytes = total => {
  if (total < 1024) return `${total} B`
  if (total < 1048576) return `${(total / 1024).toFixed(1)} KB`
  return `${(total / 1048576).toFixed(2)} MB`
}

export const duracion = ms => {
  const segundos = Math.floor(ms / 1000)
  const horas = Math.floor(segundos / 3600)
  const minutos = Math.floor((segundos % 3600) / 60)
  return `${horas}h ${minutos}m ${segundos % 60}s`
}
