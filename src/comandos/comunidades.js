import { numeroAJid, requerir, separar } from '../utiles.js'

const idGrupo = valor => requerir(valor?.endsWith('@g.us') && valor, 'Indica un ID que termine en @g.us')

const codigoDe = texto => String(texto || '').split('chat.whatsapp.com/').pop().split('?')[0].trim()

export const comunidades = [
  {
    nombre: 'miscomunidades',
    desc: 'Comunidades del bot',
    owner: true,
    run: async c => {
      const lista = Object.values(await c.sock.communityFetchAllParticipating())
      await c.responder(lista.map(x => `${x.subject}\n${x.id}`).join('\n\n') || 'Sin comunidades')
    }
  },
  {
    nombre: 'comunidad',
    desc: 'Datos de una comunidad',
    uso: 'idComunidad',
    owner: true,
    run: async c => {
      const meta = await c.sock.communityMetadata(idGrupo(c.args[0] || (c.isGroup && c.jid)))
      await c.responder(`*${meta.subject}*\n${meta.id}\nMiembros: ${meta.participants?.length ?? 0}`)
    }
  },
  {
    nombre: 'crearcomunidad',
    desc: 'Crea una comunidad',
    uso: 'nombre | descripción',
    owner: true,
    run: async c => {
      const [nombre, descripcion = 'Creada por el bot'] = separar(c.resto)
      const meta = await c.sock.communityCreate(requerir(nombre, 'Escribe el nombre'), descripcion)
      await c.responder(`Comunidad creada\n${meta?.id || ''}`)
    }
  },
  {
    nombre: 'grupocomunidad',
    desc: 'Crea un grupo dentro de una comunidad',
    uso: 'idComunidad | nombre | número',
    owner: true,
    run: async c => {
      const [padre, nombre, numero] = separar(c.resto)
      const miembro = numeroAJid(numero) || c.senderJid
      const meta = await c.sock.communityCreateGroup(
        requerir(nombre, 'Escribe el nombre'),
        [miembro],
        idGrupo(padre)
      )
      await c.responder(`Grupo creado\n${meta?.id || ''}`)
    }
  },
  {
    nombre: 'vincular',
    desc: 'Vincula este grupo a una comunidad',
    uso: 'idComunidad',
    grupo: true,
    owner: true,
    run: async c => {
      await c.sock.communityLinkGroup(c.jid, idGrupo(c.args[0]))
      await c.responder('Grupo vinculado ✅')
    }
  },
  {
    nombre: 'desvincular',
    desc: 'Desvincula este grupo',
    uso: 'idComunidad',
    grupo: true,
    owner: true,
    run: async c => {
      await c.sock.communityUnlinkGroup(c.jid, idGrupo(c.args[0]))
      await c.responder('Grupo desvinculado ✅')
    }
  },
  {
    nombre: 'subgrupos',
    desc: 'Grupos de la comunidad',
    uso: '[id]',
    owner: true,
    run: async c => {
      const datos = await c.sock.communityFetchLinkedGroups(idGrupo(c.args[0] || (c.isGroup && c.jid)))
      await c.responder(datos.linkedGroups.map(g => `${g.subject}\n${g.id}`).join('\n\n') || 'Sin grupos')
    }
  },
  {
    nombre: 'enlacecomunidad',
    desc: 'Enlace de una comunidad',
    uso: 'idComunidad',
    owner: true,
    run: async c => {
      const codigo = await c.sock.communityInviteCode(idGrupo(c.args[0]))
      await c.responder(`https://chat.whatsapp.com/${codigo}`)
    }
  },
  {
    nombre: 'infocomunidad',
    desc: 'Datos de un enlace de comunidad',
    uso: 'enlace',
    owner: true,
    run: async c => {
      const meta = await c.sock.communityGetInviteInfo(requerir(codigoDe(c.args[0]), 'Pega el enlace'))
      await c.responder(`${meta.subject}\n${meta.id}`)
    }
  },
  {
    nombre: 'salircomunidad',
    desc: 'Sale de una comunidad',
    uso: 'idComunidad confirmar',
    owner: true,
    run: async c => {
      requerir(c.args[1] === 'confirmar', 'Agrega "confirmar" al final')
      await c.sock.communityLeave(idGrupo(c.args[0]))
      await c.responder('Listo ✅')
    }
  }
]
