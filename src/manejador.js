import { AsyncLocalStorage } from 'node:async_hooks'
import {
  createHttpGateway,
  createIncomingDedupeMiddleware,
  createRateLimitMiddleware,
  definePlugin,
  getAggregateVotesInPollMessage,
  getGroupAdmins,
  getGroupSuperAdmins,
  getMessageJid,
  getSenderJid,
  isBotAdmin,
  jidNormalizedUser,
  makeBotRouter,
  makeCommandRouter,
  makePluginManager,
  makeSendQueue,
  normalizeMessageContent
} from 'baileys'
import { comandos } from './comandos/index.js'
import { ErrorUso, arroba, extraerTexto, idsPropios, numeroAJid, obtenerCitado } from './utiles.js'

const mensajeActual = new AsyncLocalStorage()

const crearPluginEco = autorizado =>
  definePlugin({
    name: 'eco',
    version: '1.0.0',
    hooks: {
      onMessage: async ctx => {
        if (ctx.text === 'eco ping' && autorizado(ctx.message)) await ctx.reply({ text: 'eco pong' })
      }
    }
  })

export const prepararSocket = async (sock, config, servicios) => {
  const ownersConfigurados = config.owners.map(numeroAJid).filter(Boolean)
  servicios.store.bind(sock.ev)
  servicios.sqlite?.bind(sock.ev)

  const cola = makeSendQueue(sock, { concurrency: 2, minDelayMs: 500, logger: servicios.logger })
  const plugins = makePluginManager({ sock, logger: servicios.logger })
  let router = null

  const esOwner = jid => [...ownersConfigurados, ...idsPropios(sock)].includes(jid)

  const sesion = {
    sock,
    config,
    servicios,
    cola,
    plugins,
    pluginEco: null,
    esOwner,
    owners: () => ownersConfigurados,
    listar: () => router.list(),
    correr: null
  }

  const autorizado = message => config.publico || message.key.fromMe || esOwner(getSenderJid(message))
  sesion.pluginEco = crearPluginEco(autorizado)

  const contexto = (base, comando, mensaje) => {
    const citado = obtenerCitado(mensaje, idsPropios(sock))
    const enviar = (contenido, opciones = {}) =>
      sock.sendMessage(base.jid, contenido, { quoted: mensaje, ...opciones })
    return {
      ...base,
      ...sesion,
      comando,
      m: mensaje,
      citado,
      resto: base.text.slice(base.text.split(/\s+/)[0].length).trim(),
      enviar,
      responder: (texto, extra = {}) => enviar({ text: texto, ...extra })
    }
  }

  const verificar = async (comando, c) => {
    if (comando.owner && !c.isOwner) throw new ErrorUso('Solo el dueño del bot puede usar este comando')
    if (comando.grupo && !c.isGroup) throw new ErrorUso('Este comando solo funciona en grupos')
    if (comando.privado && c.isGroup) throw new ErrorUso('Este comando solo funciona en chat privado')
    if (comando.admin && !c.isAdmin && !c.isOwner) throw new ErrorUso('Necesitas ser admin del grupo')
    if (comando.botAdmin && c.isGroup) {
      const meta = await sock.groupMetadata(c.jid)
      if (!idsPropios(sock).some(id => isBotAdmin(meta, id))) throw new ErrorUso('El bot necesita ser admin del grupo')
    }
  }

  const ejecutar = async (comando, c) => {
    await verificar(comando, c)
    await comando.run(c)
  }

  sesion.correr = async (nombre, c) => {
    const comando = comandos.find(x => x.nombre === nombre)
    await ejecutar(comando, { ...c, comando, args: [], text: nombre, resto: '' })
  }

  const crearRouter = () => {
    const nuevo = makeBotRouter({
      prefix: config.prefijo,
      owners: [...ownersConfigurados, ...idsPropios(sock)],
      getGroupAdmins: async jid => getGroupAdmins(await sock.groupMetadata(jid)),
      getGroupSuperAdmins: async jid => getGroupSuperAdmins(await sock.groupMetadata(jid)),
      logger: servicios.logger
    })

    for (const comando of comandos) {
      nuevo.register({
        name: comando.nombre,
        aliases: comando.alias,
        desc: comando.desc,
        usage: comando.uso,
        category: comando.categoria,
        cooldownMs: 1000,
        exec: async base => {
          const c = contexto(base, comando, mensajeActual.getStore())
          let resultado = 'success'
          try {
            await ejecutar(comando, c)
          } catch (error) {
            resultado = 'failure'
            if (!(error instanceof ErrorUso)) servicios.logger.error({ error }, `fallo en ${comando.nombre}`)
            const aviso = error instanceof ErrorUso ? error.message : `${config.prefijo}${comando.nombre} falló: ${error.message}`
            await c.responder(`❌ ${aviso}`)
          }
          await servicios.auditoria.record({
            action: `comando:${comando.nombre}`,
            actor: c.senderJid,
            outcome: resultado
          })
        }
      })
    }
    return nuevo
  }

  const procesar = async ({ message }) => {
    if (!message.message || message.key.remoteJid === 'status@broadcast') return
    const contenido = normalizeMessageContent(message.message)
    const texto = extraerTexto(contenido)
    if (!texto.trim().startsWith(config.prefijo)) return

    const original = message.key.fromMe ? jidNormalizedUser(sock.user.id) : getSenderJid(message)
    const alternos = [original, message.key.participantAlt, message.key.remoteJidAlt]
      .filter(jid => jid && !jid.endsWith('@g.us'))
      .map(jid => jidNormalizedUser(jid))
    const propietario = alternos.find(esOwner)
    const remitente = propietario || original
    const [primera] = texto.trim().split(/\s+/)
    console.log(`Comando recibido: ${primera} de ${remitente}`)
    if (!config.publico && !message.key.fromMe && !propietario) {
      console.log('Ignorado: agrega ese número en "owners" o activa "publico" en config.json')
      return
    }

    router ??= crearRouter()
    const normalizado = { ...message, message: contenido }
    const jid = getMessageJid(message)

    await mensajeActual.run(normalizado, () =>
      router.handle({
        message: normalizado,
        text: texto,
        sock,
        jid,
        senderJid: remitente,
        reply: (salida, opciones) => sock.sendMessage(jid, salida, { quoted: normalizado, ...opciones })
      })
    )
  }

  sock.use(createIncomingDedupeMiddleware({ store: servicios.idempotencia }))
  sock.use(() => {
    servicios.contadores.entrantes++
  })

  const secundario = makeCommandRouter({
    prefix: '!',
    sendMessage: (jid, contenido, opciones) => sock.sendMessage(jid, contenido, opciones),
    stopOnCommand: true,
    logger: servicios.logger
  })
  secundario.use({
    name: 'ping',
    aliases: ['p'],
    description: 'Prueba de makeCommandRouter',
    cooldownMs: 3000,
    permission: ctx => autorizado(ctx.message),
    handler: async ctx => {
      await ctx.reply({ text: 'pong desde makeCommandRouter' })
    }
  })
  sock.use(secundario.middleware())
  sock.use(procesar)

  sock.useOutgoing(createRateLimitMiddleware(servicios.limitador))
  sock.useOutgoing(() => {
    servicios.contadores.salientes++
  })

  sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
    if (action !== 'add') return
    const ajustes = await servicios.ajustes.get(id)
    if (!ajustes.welcome?.enabled) return
    const nuevos = participants.map(participante => participante.phoneNumber || participante.id)
    await sock.sendMessage(id, {
      text: `👋 Bienvenid@ ${nuevos.map(arroba).join(' ')}`,
      mentions: nuevos
    })
  })

  sock.ev.on('messages.update', async cambios => {
    for (const { key, update } of cambios) {
      if (!update.pollUpdates) continue
      const original = await servicios.store.loadMessage(key.remoteJid, key.id)
      if (!original?.message) continue
      const votos = getAggregateVotesInPollMessage(
        { message: original.message, pollUpdates: update.pollUpdates },
        sock.user?.id
      )
      console.log('Voto recibido:', votos.filter(voto => voto.voters.length).map(voto => voto.name).join(', '))
    }
  })

  sock.ev.on('messages.reaction', reacciones => {
    for (const { reaction } of reacciones) console.log('Reacción:', reaction.text || '(quitada)')
  })

  sock.ev.on('call', async llamadas => {
    for (const llamada of llamadas) {
      console.log(`Llamada ${llamada.status} de ${llamada.from}`)
      if (config.rechazarLlamadas && llamada.status === 'offer') await sock.rejectCall(llamada.id, llamada.from)
    }
  })

  let gateway = null
  if (config.gateway?.activo && config.tokenGateway) {
    gateway = createHttpGateway({
      sock,
      host: '127.0.0.1',
      port: config.gateway.puerto,
      token: config.tokenGateway,
      logger: servicios.logger
    })
    try {
      await gateway.start()
      console.log(`Gateway en http://127.0.0.1:${config.gateway.puerto}`)
    } catch (error) {
      console.log('No se pudo iniciar el gateway:', error.message)
    }
  }

  for (const pendiente of servicios.pendientes.splice(0)) {
    sock.scheduleMessage(pendiente.jid, pendiente.content, pendiente.scheduledTime, pendiente.options)
  }

  return async () => {
    cola.stop()
    await plugins.stop()
    await gateway?.close()
    if (!servicios.programados) servicios.pendientes.push(...sock.getPendingScheduledMessages())
    sock.messageScheduler.stop()
  }
}
