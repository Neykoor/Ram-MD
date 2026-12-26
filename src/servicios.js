import { mkdirSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import P from 'pino'
import {
  ConnectionWatchdog,
  InMemoryIdempotencyStore,
  createRateLimiter,
  makeAuditLog,
  makeGroupSettings,
  makeInMemoryStore,
  makeLocalMediaStorage,
  makeMemoryAuditSink,
  makeSqliteScheduledMessageStore,
  makeSqliteStore
} from 'baileys'

export const DATOS = fileURLToPath(new URL('../data/', import.meta.url))

const almacenAjustes = async archivo => {
  let datos = {}
  try {
    datos = JSON.parse(await readFile(archivo, 'utf-8'))
  } catch {
    datos = {}
  }
  const guardar = () => writeFile(archivo, JSON.stringify(datos, null, 2))
  return {
    groupSettings: {
      get: async jid => datos[jid] || {},
      set: async (jid, cambios) => {
        datos[jid] = { ...datos[jid], ...cambios, updatedAt: Date.now() }
        await guardar()
      },
      all: async () => datos,
      delete: async jid => {
        delete datos[jid]
        await guardar()
      }
    }
  }
}

const opcional = async (nombre, crear, logger) => {
  try {
    return await crear()
  } catch (error) {
    logger.warn({ motivo: error.message }, `${nombre} no disponible`)
    return null
  }
}

export const crearServicios = async () => {
  mkdirSync(DATOS, { recursive: true })
  const logger = P({ level: process.env.LOG_LEVEL || 'warn' })

  const store = makeInMemoryStore({ logger })
  const archivoStore = join(DATOS, 'store.json')
  try {
    store.readFromFile(archivoStore)
  } catch (error) {
    logger.warn({ motivo: error.message }, 'no se pudo leer el store')
  }
  const guardarStore = () => {
    try {
      store.writeToFile(archivoStore)
    } catch (error) {
      logger.warn({ motivo: error.message }, 'no se pudo guardar el store')
    }
  }
  const temporizador = setInterval(guardarStore, 30000)
  temporizador.unref()

  const sqlite = await opcional('Store SQLite', () => makeSqliteStore({ dbPath: join(DATOS, 'store.db') }), logger)
  const programados = await opcional(
    'Scheduler persistente',
    () => makeSqliteScheduledMessageStore({ dbPath: join(DATOS, 'programados.db') }),
    logger
  )

  const sumideroAuditoria = makeMemoryAuditSink()

  return {
    logger,
    store,
    sqlite,
    programados,
    ajustes: makeGroupSettings(await almacenAjustes(join(DATOS, 'grupos.json'))),
    idempotencia: new InMemoryIdempotencyStore(Date.now, 10000),
    auditoria: makeAuditLog({ sink: sumideroAuditoria.sink }),
    registros: sumideroAuditoria.events,
    vigilante: new ConnectionWatchdog({ logger }),
    limitador: createRateLimiter({
      global: { capacity: 30, refillTokens: 1, refillIntervalMs: 500 },
      perJid: { capacity: 15, refillTokens: 1, refillIntervalMs: 700 }
    }),
    media: await makeLocalMediaStorage({ dir: join(DATOS, 'media') }),
    contadores: { entrantes: 0, salientes: 0 },
    pendientes: [],
    cerrar: async () => {
      clearInterval(temporizador)
      guardarStore()
      sqlite?.close()
      programados?.close?.()
    }
  }
}
