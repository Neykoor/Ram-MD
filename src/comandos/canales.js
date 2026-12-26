import * as medios from '../medios.js'
import { requerir, separar } from '../utiles.js'

const idCanal = valor => requerir(valor?.endsWith('@newsletter') && valor, 'Indica un ID que termine en @newsletter')

const resolver = async (c, valor) => {
  requerir(valor, 'Indica el enlace o ID del canal')
  const esId = valor.endsWith('@newsletter')
  const clave = esId ? valor : valor.split('/channel/').pop().split(/[?/]/)[0]
  const meta = await c.sock.newsletterMetadata(esId ? 'jid' : 'invite', clave)
  return requerir(meta, 'Canal no encontrado')
}

const accion = (nombre, tipo, desc) => ({
  nombre,
  desc,
  uso: 'enlace | id',
  owner: true,
  run: async c => {
    const meta = await resolver(c, c.args[0])
    await c.sock.newsletterAction(meta.id, tipo)
    await c.responder('Listo ✅')
  }
})

export const canales = [
  {
    nombre: 'canal',
    desc: 'Datos de un canal',
    uso: 'enlace | id',
    run: async c => {
      const meta = await resolver(c, c.args[0])
      await c.responder(`*${meta.name}*\n${meta.id}\nSeguidores: ${meta.subscribers}\n${meta.description || ''}`)
    }
  },
  {
    nombre: 'crearcanal',
    desc: 'Crea un canal',
    uso: 'nombre | descripción',
    owner: true,
    run: async c => {
      const [nombre, descripcion = 'Canal de prueba'] = separar(c.resto)
      const meta = await c.sock.newsletterCreate(requerir(nombre, 'Escribe el nombre'), descripcion)
      await c.responder(`Canal creado\n${meta.id}`)
    }
  },
  accion('seguir', 'follow', 'Sigue un canal'),
  accion('dejarcanal', 'unfollow', 'Deja de seguir un canal'),
  accion('silenciarcanal', 'mute', 'Silencia un canal'),
  accion('sonarcanal', 'unmute', 'Quita el silencio'),
  {
    nombre: 'miscanales',
    desc: 'Canales seguidos',
    owner: true,
    run: async c => {
      const lista = Object.values(await c.sock.newsletterFetchAllParticipating())
      await c.responder(lista.map(x => `${x.name}\n${x.id}`).join('\n\n') || 'Sin canales')
    }
  },
  {
    nombre: 'nombrecanal',
    desc: 'Cambia el nombre del canal',
    uso: 'id | nombre',
    owner: true,
    run: async c => {
      const [id, nombre] = separar(c.resto)
      await c.sock.newsletterUpdateName(idCanal(id), requerir(nombre, 'Escribe el nombre'))
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'desccanal',
    desc: 'Cambia la descripción del canal',
    uso: 'id | texto',
    owner: true,
    run: async c => {
      const [id, texto] = separar(c.resto)
      await c.sock.newsletterUpdateDescription(idCanal(id), requerir(texto, 'Escribe la descripción'))
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'fotocanal',
    desc: 'Pone o quita la foto del canal',
    uso: 'id [quitar]',
    owner: true,
    run: async c => {
      const id = idCanal(c.args[0])
      if (c.args[1] === 'quitar') await c.sock.newsletterRemovePicture(id)
      else await c.sock.newsletterUpdatePicture(id, medios.imagen())
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'publicar',
    desc: 'Publica en tu canal',
    uso: 'id | texto',
    owner: true,
    run: async c => {
      const [id, texto] = separar(c.resto)
      await c.sock.sendMessage(idCanal(id), { text: texto || 'Publicación de prueba' })
      await c.responder('Publicado ✅')
    }
  },
  {
    nombre: 'mensajescanal',
    desc: 'Últimos mensajes de un canal',
    uso: 'id',
    owner: true,
    run: async c => {
      const lista = await c.sock.newsletterFetchMessages('jid', idCanal(c.args[0]), 5)
      await c.responder(JSON.stringify(lista, null, 2).slice(0, 3000))
    }
  },
  {
    nombre: 'reaccionarcanal',
    desc: 'Reacciona a una publicación',
    uso: 'id idServidor emoji',
    owner: true,
    run: async c => {
      const [id, servidor, emoji = '❤️'] = c.args
      await c.sock.newsletterReactMessage(idCanal(id), requerir(servidor, 'Falta el id de servidor'), emoji)
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'reaccionescanal',
    desc: 'Modo de reacciones del canal',
    uso: 'id ALL | BASIC | NONE',
    owner: true,
    run: async c => {
      await c.sock.newsletterReactionMode(idCanal(c.args[0]), c.args[1]?.toUpperCase() || 'ALL')
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'datoscanal',
    desc: 'Seguidores, admins y novedades',
    uso: 'id',
    owner: true,
    run: async c => {
      const id = idCanal(c.args[0])
      const { subscribers } = await c.sock.newsletterSubscribers(id)
      const admins = await c.sock.newsletterAdminCount(id)
      const vivo = await c.sock.subscribeNewsletterUpdates(id)
      await c.responder(`Seguidores: ${subscribers}\nAdmins: ${admins}\nEn vivo: ${vivo?.duration || '-'} s`)
    }
  },
  {
    nombre: 'borrarcanal',
    desc: 'Elimina tu canal',
    uso: 'id confirmar',
    owner: true,
    run: async c => {
      requerir(c.args[1] === 'confirmar', 'Agrega "confirmar" al final')
      await c.sock.newsletterDelete(idCanal(c.args[0]))
      await c.responder('Canal eliminado')
    }
  }
]
