import { numeroAJid, requerir, separar } from '../utiles.js'

const ultimos = c => [{ key: c.m.key, messageTimestamp: c.m.messageTimestamp }]

const cambio = (nombre, desc, crear, uso) => ({
  nombre,
  desc,
  uso,
  owner: true,
  run: async c => {
    await c.sock.chatModify(crear(c), c.jid)
    await c.responder('Listo ✅')
  }
})

export const chats = [
  cambio('archivar', 'Archiva o desarchiva el chat', c => ({
    archive: c.args[0] !== 'off',
    lastMessages: ultimos(c)
  }), '[off]'),
  cambio('fijarchat', 'Fija el chat', c => ({ pin: c.args[0] !== 'off' }), '[off]'),
  cambio('silenciarchat', 'Silencia el chat', c => ({
    mute: c.args[0] === 'off' ? null : Date.now() + (Number(c.args[0]) || 8) * 3600000
  }), '[horas | off]'),
  cambio('noleido', 'Marca el chat como no leído', c => ({ markRead: false, lastMessages: ultimos(c) })),
  cambio('nombrepush', 'Cambia el push name', c => ({
    pushNameSetting: requerir(c.resto, 'Escribe el nombre')
  }), 'texto'),
  {
    nombre: 'crearetiqueta',
    desc: 'Crea una etiqueta (WhatsApp Business)',
    uso: 'id | nombre',
    owner: true,
    run: async c => {
      const [id, name] = separar(c.resto)
      requerir(id && name, 'Indica id y nombre')
      await c.sock.addLabel(c.jid, { id, name, color: 1 })
      await c.responder('Etiqueta creada ✅')
    }
  },
  {
    nombre: 'etiquetar',
    desc: 'Etiqueta el chat o mensaje citado',
    uso: 'id [quitar]',
    owner: true,
    run: async c => {
      const id = requerir(c.args[0], 'Indica el id de etiqueta')
      const quitar = c.args[1] === 'quitar'
      if (c.citado) {
        await c.sock[quitar ? 'removeMessageLabel' : 'addMessageLabel'](c.jid, c.citado.key.id, id)
      } else {
        await c.sock[quitar ? 'removeChatLabel' : 'addChatLabel'](c.jid, id)
      }
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'respuestarapida',
    desc: 'Crea una respuesta rápida (Business)',
    uso: 'atajo | mensaje',
    owner: true,
    run: async c => {
      const [shortcut, message] = separar(c.resto)
      requerir(shortcut && message, 'Indica atajo y mensaje')
      await c.sock.addOrEditQuickReply({ shortcut, message, keywords: [], count: 0 })
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'guardarcontacto',
    desc: 'Guarda un contacto',
    uso: 'número | nombre',
    owner: true,
    run: async c => {
      const [numero, fullName] = separar(c.resto)
      const jid = requerir(numeroAJid(numero), 'Número no válido')
      await c.sock.addOrEditContact(jid, { fullName: requerir(fullName, 'Escribe el nombre') })
      await c.responder('Contacto guardado ✅')
    }
  },
  {
    nombre: 'quitarcontacto',
    desc: 'Elimina un contacto',
    uso: 'número',
    owner: true,
    run: async c => {
      await c.sock.removeContact(requerir(numeroAJid(c.args.join('')), 'Número no válido'))
      await c.responder('Listo ✅')
    }
  }
]
