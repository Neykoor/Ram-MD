import {
  RetryQueue,
  createPrometheusExporter,
  createRateLimiter,
  fetchLatestWaWebVersion,
  makeFakeWASocket,
  makeIdempotencyGuard,
  makeKeyValueAuthState,
  recordEvents,
  replayEvents,
  withRetry
} from 'baileys'
import { dormir, requerir } from '../utiles.js'

const json = valor => JSON.stringify(valor, null, 2).slice(0, 3500)

export const pruebaReintento = async () => {
  let intentos = 0
  await withRetry(
    async () => {
      intentos++
      if (intentos < 3) throw new Error('fallo simulado')
    },
    { maxAttempts: 5, baseDelayMs: 50 }
  )
  const cola = new RetryQueue({ checkIntervalMs: 50 })
  let vueltas = 0
  await new Promise((resolver, rechazar) => {
    cola.add(
      'demo',
      async () => {
        if (++vueltas < 2) throw new Error('fallo simulado')
      },
      { maxAttempts: 3, baseDelayMs: 50, onSuccess: resolver, onError: rechazar }
    )
  })
  return `withRetry: ${intentos} intentos\nRetryQueue: ${vueltas} intentos`
}

export const pruebaLimite = async () => {
  const limitador = createRateLimiter({ perJid: { capacity: 3, refillTokens: 1, refillIntervalMs: 60000 } })
  return Array.from({ length: 5 }, (_, i) => `${i + 1}: ${limitador.tryAcquire('demo') ? 'ok' : 'bloqueado'}`).join('\n')
}

export const pruebaIdempotencia = async store => {
  const guardia = makeIdempotencyGuard({ store })
  const clave = `demo:${Date.now()}`
  const primera = await guardia.runOnce(clave, async () => 'hecho')
  const segunda = await guardia.runOnce(clave, async () => 'hecho')
  return `Primera: ${primera.executed}\nRepetida: ${segunda.executed}`
}

export const pruebaFalso = async () => {
  const falso = makeFakeWASocket()
  await falso.sendMessage('1@s.whatsapp.net', { text: 'hola' })
  return `Mensajes capturados: ${falso.sentMessages.length}`
}

export const pruebaGrabacion = async () => {
  const origen = makeFakeWASocket()
  const { recording, stop } = recordEvents(origen.ev, { events: ['messages.upsert'] })
  origen.receive({ key: { id: '1', remoteJid: '1@s.whatsapp.net' }, message: { conversation: 'hola' } })
  stop()
  const destino = makeFakeWASocket()
  let repetidos = 0
  destino.ev.on('messages.upsert', () => repetidos++)
  await replayEvents(destino.ev, recording, { speed: 0 })
  return `Grabados: ${recording.events.length}\nReproducidos: ${repetidos}`
}

export const pruebaLlaveValor = async () => {
  const datos = new Map()
  const storage = {
    get: async key => datos.get(key),
    set: async (key, value) => {
      datos.set(key, value)
    },
    delete: async key => {
      datos.delete(key)
    },
    list: async prefijo =>
      [...datos].filter(([key]) => key.startsWith(prefijo)).map(([key, value]) => ({ key, value }))
  }
  const auth = await makeKeyValueAuthState({ storage, passphrase: 'clave-de-demostracion', prefix: 'demo' })
  await auth.saveCreds()
  const cifrado = [...datos.values()].some(valor => String(valor).startsWith('enc:v1:'))
  await auth.close()
  return `Claves guardadas: ${datos.size}\nCifrado: ${cifrado ? 'sí' : 'no'}`
}

const utilidad = (nombre, desc, obtener) => ({
  nombre,
  desc,
  owner: true,
  run: async c => c.responder(await obtener(c))
})

export const sistema = [
  utilidad('salud', 'Estado del socket', c => json(c.sock.getHealth())),
  utilidad('metricas', 'Métricas del socket', c => json(c.sock.getMetrics())),
  utilidad('prometheus', 'Métricas en formato Prometheus', c =>
    createPrometheusExporter({ sock: c.sock }).render().slice(0, 3500)
  ),
  utilidad('contadores', 'Contadores de middleware', c => json(c.servicios.contadores)),
  utilidad('waversion', 'Versión de WhatsApp Web', async () => json(await fetchLatestWaWebVersion())),
  utilidad('limite', 'Prueba del rate limiter', pruebaLimite),
  utilidad('reintento', 'Prueba de reintentos', pruebaReintento),
  utilidad('idempotencia', 'Prueba de idempotencia', c => pruebaIdempotencia(c.servicios.idempotencia)),
  utilidad('socketfalso', 'Prueba del socket falso', pruebaFalso),
  utilidad('grabacion', 'Graba y reproduce eventos', pruebaGrabacion),
  utilidad('llavevalor', 'Auth cifrado en llave-valor', pruebaLlaveValor),
  utilidad('auditoria', 'Últimos comandos ejecutados', c =>
    c.servicios.registros
      .slice(-15)
      .map(r => `${new Date(r.timestamp).toISOString()} ${r.action} ${r.outcome}`)
      .join('\n') || 'Sin registros'
  ),
  utilidad('cachemedia', 'Caché de descargas', c => `Elementos: ${c.sock.mediaCache.size()}`),
  utilidad('historial', 'Mensajes guardados en memoria', async c => {
    const lista = await c.servicios.store.loadMessages(c.jid, 10)
    return `Mensajes en este chat: ${lista.length}\nChats en store: ${c.servicios.store.chats.length}`
  }),
  utilidad('buscar', 'Busca en el store SQLite', c => {
    requerir(c.servicios.sqlite, 'Instala infinitysqlite para usar SQLite')
    const resultados = c.servicios.sqlite.messages.search(requerir(c.resto, 'Escribe el texto'), {
      jid: c.jid,
      limit: 5
    })
    return resultados.length ? json(resultados.map(r => r.message)) : 'Sin resultados'
  }),
  {
    nombre: 'programar',
    desc: 'Programa un mensaje',
    uso: 'segundos texto',
    owner: true,
    run: async c => {
      const segundos = Number(c.args[0]) || 30
      const texto = c.args.slice(1).join(' ') || 'Mensaje programado ⏰'
      const tarea = c.sock.scheduleMessageDelay(c.jid, { text: texto }, segundos * 1000)
      await c.responder(`Programado en ${segundos}s\nID: ${tarea.id}`)
    }
  },
  utilidad('programados', 'Mensajes pendientes', c =>
    c.sock
      .getPendingScheduledMessages()
      .map(t => `${t.id} ${t.scheduledTime.toISOString()}`)
      .join('\n') || 'Sin pendientes'
  ),
  utilidad('cancelar', 'Cancela un mensaje programado', c =>
    c.sock.cancelScheduledMessage(requerir(c.args[0], 'Indica el id')) ? 'Cancelado ✅' : 'No existe'
  ),
  {
    nombre: 'cola',
    desc: 'Envía mensajes con makeSendQueue',
    uso: '[cantidad]',
    owner: true,
    run: async c => {
      const total = Math.min(Number(c.args[0]) || 3, 10)
      await Promise.all(
        Array.from({ length: total }, (_, i) => c.cola.enqueue(c.jid, { text: `Cola ${i + 1}/${total}` }))
      )
    }
  },
  {
    nombre: 'plugin',
    desc: 'Activa el plugin eco',
    uso: 'on | off',
    owner: true,
    run: async c => {
      const activo = Boolean(c.plugins.get('eco'))
      if (c.args[0] === 'on' && !activo) await c.plugins.register(c.pluginEco)
      if (c.args[0] === 'off' && activo) await c.plugins.unregister('eco')
      const lista = c.plugins.list().map(p => `${p.name} ${p.version}`)
      await c.responder(`Plugins: ${lista.join(', ') || 'ninguno'}\nCon el plugin activo escribe: eco ping`)
    }
  },
  {
    nombre: 'presencia',
    desc: 'Presencia global en línea',
    uso: 'on | off',
    owner: true,
    run: async c => {
      const estado = c.args[0] === 'on' ? 'available' : 'unavailable'
      await c.sock.sendPresenceUpdate(estado)
      await dormir(500)
      await c.responder(`Presencia global: ${estado}`)
    }
  }
]
