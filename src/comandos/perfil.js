import { getDevice, normalizeMessageContent } from 'baileys'
import * as medios from '../medios.js'
import { numeroAJid, requerir } from '../utiles.js'

const persona = c =>
  c.mentioned[0] || c.citado?.participante || numeroAJid(c.args.join('')) || c.senderJid

const privacidades = {
  ultimavez: 'updateLastSeenPrivacy',
  enlinea: 'updateOnlinePrivacy',
  foto: 'updateProfilePicturePrivacy',
  estado: 'updateStatusPrivacy',
  lectura: 'updateReadReceiptsPrivacy',
  grupos: 'updateGroupsAddPrivacy',
  llamadas: 'updateCallPrivacy',
  mensajes: 'updateMessagesPrivacy'
}

const bloqueo = (nombre, accion, desc) => ({
  nombre,
  desc,
  uso: '@usuario | número',
  owner: true,
  run: async c => {
    const jid = persona(c)
    requerir(!c.esOwner(jid), 'No puedes aplicar esto a un dueño')
    await c.sock.updateBlockStatus(jid, accion)
    await c.responder('Listo ✅')
  }
})

export const perfil = [
  {
    nombre: 'existe',
    desc: 'Comprueba si un número tiene WhatsApp',
    uso: 'número',
    run: async c => {
      const numero = requerir(c.args.join('').replace(/\D/g, ''), 'Escribe el número')
      const [dato] = (await c.sock.onWhatsApp(numero)) || []
      await c.responder(dato?.exists ? `Sí: ${dato.jid}` : 'No está en WhatsApp')
    }
  },
  {
    nombre: 'perfil',
    desc: 'Foto, info y estado de un usuario',
    uso: '[@usuario | número]',
    run: async c => {
      const jid = persona(c)
      const foto = await c.sock.profilePictureUrl(jid, 'image').catch(() => null)
      const info = await c.sock.fetchStatus(jid).catch(() => null)
      const temporales = await c.sock.fetchDisappearingDuration(jid).catch(() => null)
      const negocio = await c.sock.getBusinessProfile(jid).catch(() => null)
      const texto = [
        `JID: ${jid}`,
        `Info: ${info?.[0]?.status?.status || '-'}`,
        `Temporales: ${temporales?.[0]?.disappearingMode?.duration ?? 0}`,
        `Negocio: ${negocio ? negocio.category || 'sí' : 'no'}`
      ].join('\n')
      await c.enviar(foto ? { image: { url: foto }, caption: texto } : { text: texto })
    }
  },
  {
    nombre: 'dispositivo',
    desc: 'Dispositivo del mensaje citado',
    run: async c => c.responder(getDevice((c.citado || c.m).key.id))
  },
  {
    nombre: 'ponerfoto',
    desc: 'Cambia la foto del bot',
    owner: true,
    run: async c => {
      const citada = c.citado && normalizeMessageContent(c.citado.message)?.imageMessage
      const foto = citada
        ? await c.sock.downloadMedia({ key: c.citado.key, message: { imageMessage: citada } })
        : medios.imagen()
      await c.sock.updateProfilePicture(c.sock.user.id, foto)
      await c.responder('Foto actualizada ✅')
    }
  },
  {
    nombre: 'quitarfoto',
    desc: 'Quita la foto del bot',
    owner: true,
    run: async c => {
      await c.sock.removeProfilePicture(c.sock.user.id)
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'ponernombre',
    desc: 'Cambia el nombre del bot',
    uso: 'texto',
    owner: true,
    run: async c => {
      await c.sock.updateProfileName(requerir(c.resto, 'Escribe el nombre'))
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'ponerinfo',
    desc: 'Cambia la info del bot',
    uso: 'texto',
    owner: true,
    run: async c => {
      await c.sock.updateProfileStatus(requerir(c.resto, 'Escribe la info'))
      await c.responder('Listo ✅')
    }
  },
  bloqueo('bloquear', 'block', 'Bloquea un usuario'),
  bloqueo('desbloquear', 'unblock', 'Desbloquea un usuario'),
  {
    nombre: 'bloqueados',
    desc: 'Lista de bloqueados',
    owner: true,
    run: async c => c.responder((await c.sock.fetchBlocklist()).join('\n') || 'Nadie bloqueado')
  },
  {
    nombre: 'privacidad',
    desc: 'Ajustes de privacidad',
    owner: true,
    run: async c => c.responder(JSON.stringify(await c.sock.fetchPrivacySettings(true), null, 2))
  },
  {
    nombre: 'ajustarprivacidad',
    desc: 'Cambia un ajuste de privacidad',
    uso: `${Object.keys(privacidades).join(' | ')} valor`,
    owner: true,
    run: async c => {
      const [tipo, valor] = c.args
      requerir(privacidades[tipo] && valor, 'Indica tipo y valor')
      await c.sock[privacidades[tipo]](valor)
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'temporalesdefecto',
    desc: 'Temporales para chats nuevos',
    uso: 'segundos',
    owner: true,
    run: async c => {
      await c.sock.updateDefaultDisappearingMode(Number(c.args[0]) || 0)
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'vistaprevia',
    desc: 'Activa o desactiva vistas previas',
    uso: 'on | off',
    owner: true,
    run: async c => {
      await c.sock.updateDisableLinkPreviewsPrivacy(c.args[0] === 'off')
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'usuario',
    desc: 'Busca un nombre de usuario',
    uso: '@nombre [pin]',
    owner: true,
    run: async c => {
      const dato = await c.sock.lookupUsername(requerir(c.args[0], 'Escribe el usuario'), { pin: c.args[1] })
      await c.responder(dato ? JSON.stringify(dato, null, 2) : 'No encontrado')
    }
  },
  {
    nombre: 'llamada',
    desc: 'Crea un enlace de llamada',
    uso: 'audio | video',
    run: async c => {
      const tipo = c.args[0] === 'audio' ? 'audio' : 'video'
      const token = await c.sock.createCallLink(tipo)
      await c.responder(`https://call.whatsapp.com/${tipo === 'audio' ? 'voice' : 'video'}/${token}`)
    }
  },
  {
    nombre: 'lid',
    desc: 'Convierte entre LID y número',
    uso: '[@usuario | número]',
    run: async c => {
      const jid = persona(c)
      const mapa = c.sock.signalRepository.lidMapping
      const otro = jid.endsWith('@lid') ? await mapa.getPNForLID(jid) : await mapa.getLIDForPN(jid)
      await c.responder(`${jid}\n↔ ${otro || 'sin datos'}`)
    }
  },
  {
    nombre: 'cuenta',
    desc: 'Límites de la cuenta',
    owner: true,
    run: async c => {
      const restriccion = await c.sock.fetchAccountReachoutTimelock()
      const limite = await c.sock.fetchNewChatMessageCap()
      await c.responder(JSON.stringify({ restriccion, limite }, null, 2))
    }
  }
]
