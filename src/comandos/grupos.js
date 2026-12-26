import { getGroupAdmins } from 'baileys'
import { arroba, numeroAJid, requerir } from '../utiles.js'

const afectados = c => {
  const lista = [...c.mentioned]
  if (c.citado?.participante) lista.push(c.citado.participante)
  const numero = numeroAJid(c.args.join(''))
  if (!lista.length && numero) lista.push(numero)
  requerir(lista.length, 'Menciona, responde o escribe el número')
  return [...new Set(lista)]
}

const participantes = (nombre, accion, desc) => ({
  nombre,
  desc,
  uso: '@usuario | número',
  grupo: true,
  admin: true,
  botAdmin: true,
  run: async c => {
    const resultado = await c.sock.groupParticipantsUpdate(c.jid, afectados(c), accion)
    await c.responder(resultado.map(x => `${x.jid}: ${x.status}`).join('\n'))
  }
})

const ajuste = (nombre, valor, desc) => ({
  nombre,
  desc,
  grupo: true,
  admin: true,
  botAdmin: true,
  run: async c => {
    await c.sock.groupSettingUpdate(c.jid, valor)
    await c.responder('Listo ✅')
  }
})

const solicitudes = (nombre, accion, desc) => ({
  nombre,
  desc,
  uso: 'número',
  grupo: true,
  admin: true,
  botAdmin: true,
  run: async c => {
    const pendientes = await c.sock.groupRequestParticipantsList(c.jid)
    const numero = numeroAJid(c.args.join(''))
    const lista = numero ? [numero] : pendientes.map(x => x.jid)
    requerir(lista.length, 'No hay solicitudes')
    const resultado = await c.sock.groupRequestParticipantsUpdate(c.jid, lista, accion)
    await c.responder(resultado.map(x => `${x.jid}: ${x.status}`).join('\n'))
  }
})

const codigoDe = texto => String(texto || '').split('chat.whatsapp.com/').pop().split('?')[0].trim()

export const grupos = [
  {
    nombre: 'grupo',
    desc: 'Información del grupo',
    grupo: true,
    run: async c => {
      const meta = await c.sock.groupMetadata(c.jid)
      await c.responder(
        [
          `*${meta.subject}*`,
          `ID: ${meta.id}`,
          `Miembros: ${meta.participants.length}`,
          `Admins: ${meta.participants.filter(p => p.admin).length}`,
          `Solo admins escriben: ${meta.announce ? 'sí' : 'no'}`,
          `Info bloqueada: ${meta.restrict ? 'sí' : 'no'}`,
          `Descripción: ${meta.desc || '-'}`
        ].join('\n')
      )
    }
  },
  {
    nombre: 'admins',
    desc: 'Lista los admins',
    grupo: true,
    run: async c => {
      const meta = await c.sock.groupMetadata(c.jid)
      const ids = getGroupAdmins(meta).filter(id => meta.participants.some(p => p.id === id))
      await c.responder(ids.map(arroba).join('\n') || 'Sin admins', { mentions: ids })
    }
  },
  {
    nombre: 'misgrupos',
    desc: 'Grupos donde está el bot',
    owner: true,
    run: async c => {
      const todos = Object.values(await c.sock.groupFetchAllParticipating())
      await c.responder(todos.map(g => `${g.subject}\n${g.id}`).join('\n\n') || 'Sin grupos')
    }
  },
  {
    nombre: 'creargrupo',
    desc: 'Crea un grupo contigo',
    uso: 'nombre',
    owner: true,
    run: async c => {
      const nombre = requerir(c.resto.replace(/@\d+/g, '').trim(), 'Escribe el nombre')
      const miembros = c.mentioned.length ? c.mentioned : [c.senderJid]
      const meta = await c.sock.groupCreate(nombre, miembros)
      await c.responder(`Grupo creado: ${meta.subject}\n${meta.id}`)
    }
  },
  participantes('agregar', 'add', 'Agrega miembros'),
  participantes('expulsar', 'remove', 'Expulsa miembros'),
  participantes('promover', 'promote', 'Da admin'),
  participantes('degradar', 'demote', 'Quita admin'),
  {
    nombre: 'nombregrupo',
    desc: 'Cambia el nombre',
    uso: 'texto',
    grupo: true,
    admin: true,
    run: async c => c.sock.groupUpdateSubject(c.jid, requerir(c.resto, 'Escribe el nombre'))
  },
  {
    nombre: 'descgrupo',
    desc: 'Cambia la descripción',
    uso: '[texto]',
    grupo: true,
    admin: true,
    run: async c => c.sock.groupUpdateDescription(c.jid, c.resto || undefined)
  },
  ajuste('cerrar', 'announcement', 'Solo admins escriben'),
  ajuste('abrir', 'not_announcement', 'Todos escriben'),
  ajuste('bloquearinfo', 'locked', 'Solo admins editan info'),
  ajuste('desbloquearinfo', 'unlocked', 'Todos editan info'),
  {
    nombre: 'enlace',
    desc: 'Enlace de invitación',
    grupo: true,
    admin: true,
    botAdmin: true,
    run: async c => c.responder(`https://chat.whatsapp.com/${await c.sock.groupInviteCode(c.jid)}`)
  },
  {
    nombre: 'revocar',
    desc: 'Genera un enlace nuevo',
    grupo: true,
    admin: true,
    botAdmin: true,
    run: async c => c.responder(`https://chat.whatsapp.com/${await c.sock.groupRevokeInvite(c.jid)}`)
  },
  {
    nombre: 'infoinvitacion',
    desc: 'Datos de un enlace de grupo',
    uso: 'enlace',
    run: async c => {
      const meta = await c.sock.groupGetInviteInfo(requerir(codigoDe(c.args[0]), 'Pega el enlace'))
      await c.responder(`${meta.subject}\nMiembros: ${meta.size ?? meta.participants.length}`)
    }
  },
  {
    nombre: 'unirse',
    desc: 'Entra a un grupo por enlace',
    uso: 'enlace',
    owner: true,
    run: async c => {
      const jid = await c.sock.groupAcceptInvite(requerir(codigoDe(c.args[0]), 'Pega el enlace'))
      await c.responder(`Resultado: ${jid || 'solicitud enviada'}`)
    }
  },
  {
    nombre: 'salir',
    desc: 'El bot sale del grupo',
    grupo: true,
    owner: true,
    run: async c => {
      requerir(c.args[0] === 'confirmar', `Escribe ${c.config.prefijo}salir confirmar`)
      await c.sock.groupLeave(c.jid)
    }
  },
  {
    nombre: 'solicitudes',
    desc: 'Solicitudes pendientes',
    grupo: true,
    admin: true,
    botAdmin: true,
    run: async c => {
      const lista = await c.sock.groupRequestParticipantsList(c.jid)
      await c.responder(lista.map(x => x.jid).join('\n') || 'No hay solicitudes')
    }
  },
  solicitudes('aprobar', 'approve', 'Aprueba solicitudes'),
  solicitudes('rechazar', 'reject', 'Rechaza solicitudes'),
  {
    nombre: 'efimeros',
    desc: 'Duración de mensajes del grupo',
    uso: 'segundos',
    grupo: true,
    admin: true,
    run: async c => {
      await c.sock.groupToggleEphemeral(c.jid, Number(c.args[0]) || 0)
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'modoagregar',
    desc: 'Quién puede agregar miembros',
    uso: 'admins | todos',
    grupo: true,
    admin: true,
    botAdmin: true,
    run: async c => {
      await c.sock.groupMemberAddMode(c.jid, c.args[0] === 'todos' ? 'all_member_add' : 'admin_add')
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'aprobacion',
    desc: 'Aprobación de nuevos miembros',
    uso: 'on | off',
    grupo: true,
    admin: true,
    botAdmin: true,
    run: async c => {
      await c.sock.groupJoinApprovalMode(c.jid, c.args[0] === 'on' ? 'on' : 'off')
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'etiquetabot',
    desc: 'Etiqueta del bot en el grupo',
    uso: 'texto',
    grupo: true,
    owner: true,
    run: async c => c.sock.updateMemberLabel(c.jid, c.resto)
  },
  {
    nombre: 'bienvenida',
    desc: 'Activa la bienvenida',
    uso: 'on | off',
    grupo: true,
    admin: true,
    run: async c => {
      await c.servicios.ajustes.set(c.jid, { welcome: { enabled: c.args[0] === 'on' } })
      const actual = await c.servicios.ajustes.get(c.jid)
      await c.responder(`Bienvenida: ${actual.welcome?.enabled ? 'activada' : 'desactivada'}`)
    }
  }
]
