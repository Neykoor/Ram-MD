import { getAggregateVotesInPollMessage, proto } from 'baileys'
import { arroba, dormir, idsPropios, requerir, separar } from '../utiles.js'

const vcard = (nombre, numero) => ({
  displayName: nombre,
  vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${nombre}\nTEL;type=CELL;waid=${numero}:+${numero}\nEND:VCARD`
})

const numeroPropio = sock => sock.user.id.split('@')[0].split(':')[0]

const objetivo = c => c.citado || c.m

export const mensajes = [
  {
    nombre: 'texto',
    desc: 'Mensaje de texto',
    uso: '[texto]',
    run: async c => c.enviar({ text: c.resto || 'Texto de prueba ✅' })
  },
  {
    nombre: 'formato',
    desc: 'Formatos de texto de WhatsApp',
    run: async c =>
      c.responder('*Negrita*\n_Cursiva_\n~Tachado~\n```Monoespacio```\n`Código`\n> Cita\n- Lista\n1. Numerada')
  },
  {
    nombre: 'mencion',
    desc: 'Menciona al remitente',
    run: async c => c.responder(`Hola ${arroba(c.senderJid)}`, { mentions: [c.senderJid] })
  },
  {
    nombre: 'todos',
    desc: 'Menciona a todo el grupo',
    uso: '[texto]',
    grupo: true,
    admin: true,
    run: async c => c.responder(c.resto || 'Atención @todos', { mentionAll: true })
  },
  {
    nombre: 'citar',
    desc: 'Responde citando tu mensaje',
    run: async c => c.responder('Respuesta citada ✅')
  },
  {
    nombre: 'reaccion',
    desc: 'Reacciona a un mensaje',
    uso: '[emoji]',
    run: async c => c.sock.sendMessage(c.jid, { react: { text: c.args[0] || '🔥', key: objetivo(c).key } })
  },
  {
    nombre: 'editar',
    desc: 'Envía y edita un mensaje',
    run: async c => {
      const enviado = await c.responder('Mensaje original')
      await dormir(2000)
      await c.sock.sendMessage(c.jid, { text: 'Mensaje editado ✅', edit: enviado.key })
    }
  },
  {
    nombre: 'borrar',
    desc: 'Envía un mensaje y lo borra',
    run: async c => {
      const enviado = await c.responder('Este mensaje se borrará en 3 segundos')
      await dormir(3000)
      await c.sock.sendMessage(c.jid, { delete: enviado.key })
    }
  },
  {
    nombre: 'reenviar',
    desc: 'Reenvía el mensaje citado',
    run: async c => c.sock.sendMessage(c.jid, { forward: objetivo(c), force: true })
  },
  {
    nombre: 'fijar',
    desc: 'Fija un mensaje 24 h',
    botAdmin: true,
    run: async c => {
      if (c.isGroup) requerir(c.isAdmin || c.isOwner, 'Necesitas ser admin del grupo')
      await c.sock.sendMessage(c.jid, { pin: objetivo(c).key, type: proto.PinInChat.Type.PIN_FOR_ALL, time: 86400 })
    }
  },
  {
    nombre: 'desfijar',
    desc: 'Desfija el mensaje citado',
    botAdmin: true,
    run: async c => {
      if (c.isGroup) requerir(c.isAdmin || c.isOwner, 'Necesitas ser admin del grupo')
      requerir(c.citado, 'Responde al mensaje fijado')
      await c.sock.sendMessage(c.jid, { pin: c.citado.key, type: proto.PinInChat.Type.UNPIN_FOR_ALL })
    }
  },
  {
    nombre: 'conservar',
    desc: 'Conserva un mensaje temporal',
    run: async c =>
      c.sock.sendMessage(c.jid, { keep: objetivo(c).key, type: proto.KeepType.KEEP_FOR_ALL })
  },
  {
    nombre: 'destacar',
    desc: 'Destaca un mensaje',
    uso: '[off]',
    owner: true,
    run: async c => {
      const { key } = objetivo(c)
      await c.sock.star(c.jid, [{ id: key.id, fromMe: key.fromMe }], c.args[0] !== 'off')
      await c.responder('Listo ⭐')
    }
  },
  {
    nombre: 'ubicacion',
    desc: 'Envía una ubicación',
    run: async c =>
      c.enviar({
        location: {
          degreesLatitude: 19.4326,
          degreesLongitude: -99.1332,
          name: 'Zócalo',
          address: 'Ciudad de México'
        }
      })
  },
  {
    nombre: 'contacto',
    desc: 'Envía un contacto',
    run: async c =>
      c.enviar({ contacts: { displayName: 'Bot', contacts: [vcard('Bot Prueba', numeroPropio(c.sock))] } })
  },
  {
    nombre: 'contactos',
    desc: 'Envía varios contactos',
    run: async c =>
      c.enviar({
        contacts: {
          displayName: '2 contactos',
          contacts: [vcard('Bot Uno', numeroPropio(c.sock)), vcard('Bot Dos', numeroPropio(c.sock))]
        }
      })
  },
  {
    nombre: 'encuesta',
    desc: 'Crea una encuesta',
    uso: 'pregunta | opción | opción',
    run: async c => {
      const [name = '¿Funciona Baileys?', ...values] = separar(c.resto)
      await c.enviar({
        poll: { name, values: values.length >= 2 ? values : ['Sí', 'No'], selectableCount: 1 }
      })
    }
  },
  {
    nombre: 'votos',
    desc: 'Cuenta los votos de la encuesta citada',
    run: async c => {
      requerir(c.citado, 'Responde a una encuesta enviada por el bot')
      const original = await c.servicios.store.loadMessage(c.citado.key.remoteJid, c.citado.key.id)
      requerir(original, 'Esa encuesta no está en el store')
      const votos = getAggregateVotesInPollMessage(original, idsPropios(c.sock)[0])
      await c.responder(votos.map(voto => `${voto.name}: ${voto.voters.length}`).join('\n') || 'Sin votos')
    }
  },
  {
    nombre: 'resultado',
    desc: 'Envía un resultado de encuesta',
    run: async c =>
      c.enviar({
        pollResult: {
          name: '¿Funciona Baileys?',
          votes: [
            { name: 'Sí', voteCount: 9 },
            { name: 'No', voteCount: 1 }
          ]
        }
      })
  },
  {
    nombre: 'evento',
    desc: 'Crea un evento con llamada',
    run: async c =>
      c.enviar({
        event: {
          name: 'Prueba de Baileys',
          description: 'Evento creado por el bot',
          startDate: new Date(Date.now() + 3600000),
          endDate: new Date(Date.now() + 7200000),
          call: 'video'
        }
      })
  },
  {
    nombre: 'invitacion',
    desc: 'Tarjeta de invitación al grupo',
    grupo: true,
    admin: true,
    botAdmin: true,
    run: async c => {
      const inviteCode = await c.sock.groupInviteCode(c.jid)
      const meta = await c.sock.groupMetadata(c.jid)
      await c.enviar({
        groupInvite: {
          inviteCode,
          inviteExpiration: Math.floor(Date.now() / 1000) + 259200,
          text: 'Únete al grupo',
          jid: c.jid,
          subject: meta.subject
        }
      })
    }
  },
  {
    nombre: 'temporales',
    desc: 'Mensajes temporales del chat',
    uso: '0 | 86400 | 604800 | 7776000',
    admin: true,
    run: async c => {
      const segundos = Number(requerir(c.args[0], 'Indica los segundos'))
      requerir([0, 86400, 604800, 7776000].includes(segundos), 'Valor no válido')
      await c.sock.sendMessage(c.jid, { disappearingMessagesInChat: segundos })
    }
  },
  {
    nombre: 'preview',
    desc: 'Texto con vista previa de enlace',
    uso: '[url]',
    run: async c => c.responder(`Mira esto: ${c.args[0] || 'https://github.com/Neykoor/BaileysX'}`)
  },
  {
    nombre: 'ia',
    desc: 'Mensaje con icono de IA',
    privado: true,
    run: async c => c.enviar({ text: c.resto || 'Mensaje con icono de IA', ai: true })
  },
  {
    nombre: 'pedirnumero',
    desc: 'Solicita el número de teléfono',
    owner: true,
    privado: true,
    run: async c => c.enviar({ requestPhoneNumber: true })
  },
  {
    nombre: 'compartirnumero',
    desc: 'Comparte el número del bot',
    owner: true,
    privado: true,
    run: async c => c.sock.sendMessage(c.jid, { sharePhoneNumber: true })
  },
  {
    nombre: 'limitar',
    desc: 'Privacidad avanzada del chat',
    uso: 'on | off',
    owner: true,
    run: async c => c.sock.sendMessage(c.jid, { limitSharing: c.args[0] !== 'off' })
  },
  {
    nombre: 'escribiendo',
    desc: 'Presencia escribiendo',
    run: async c => {
      await c.sock.presenceSubscribe(c.jid)
      await c.sock.sendPresenceUpdate('composing', c.jid)
      await dormir(3000)
      await c.sock.sendPresenceUpdate('paused', c.jid)
    }
  },
  {
    nombre: 'grabando',
    desc: 'Presencia grabando audio',
    run: async c => {
      await c.sock.sendPresenceUpdate('recording', c.jid)
      await dormir(3000)
      await c.sock.sendPresenceUpdate('paused', c.jid)
    }
  },
  {
    nombre: 'leido',
    desc: 'Marca tu mensaje como leído',
    run: async c => c.sock.readMessages([c.m.key])
  }
]
