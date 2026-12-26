import * as medios from '../medios.js'
import { requerir } from '../utiles.js'

const audiencia = c => {
  const lista = c.owners()
  if (c.args[0] === 'aqui') return [...lista, c.jid]
  requerir(lista.length, 'Agrega tu número en owners o usa "aqui" para publicar al chat actual')
  return lista
}

export const estados = [
  {
    nombre: 'estado',
    desc: 'Publica un estado de texto',
    uso: '[aqui] texto',
    owner: true,
    run: async c => {
      const text = (c.args[0] === 'aqui' ? c.args.slice(1).join(' ') : c.resto) || 'Estado de prueba'
      await c.sock.sendStatusWhatsApp({ text }, audiencia(c))
      await c.responder('Estado publicado ✅')
    }
  },
  {
    nombre: 'estadoimagen',
    desc: 'Publica un estado con imagen',
    uso: '[aqui]',
    owner: true,
    run: async c => {
      await c.sock.sendStatusWhatsApp({ image: medios.imagen(), caption: 'Estado de prueba' }, audiencia(c))
      await c.responder('Estado publicado ✅')
    }
  },
  {
    nombre: 'estadogrupo',
    desc: 'Publica un estado en el grupo',
    uso: '[texto]',
    grupo: true,
    admin: true,
    run: async c => {
      await c.sock.sendMessage(c.jid, { groupStatusMessage: { text: c.resto || 'Estado de grupo' } })
      await c.responder('Estado de grupo publicado ✅')
    }
  }
]
