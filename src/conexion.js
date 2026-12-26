import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import qrcode from 'qrcode-terminal'
import makeWASocket, {
  Browsers,
  fetchLatestBaileysVersion,
  formatPairingCode,
  makeCacheableSignalKeyStore,
  normalizePairingCode,
  useMultiFileAuthState,
  useSingleFileAuthState,
  useSqliteAuthState
} from 'baileys'
import { DATOS } from './servicios.js'
import { prepararSocket } from './manejador.js'
import { dormir, soloDigitos } from './utiles.js'

const preguntarNumero = async () => {
  if (!process.stdin.isTTY) return ''
  const consola = createInterface({ input: process.stdin, output: process.stdout })
  consola.on('SIGINT', () => process.exit(0))
  try {
    while (true) {
      const respuesta = await consola.question('\nEscribe tu número con código de país (Enter para usar QR): ')
      const numero = soloDigitos(respuesta)
      if (!respuesta.trim() || (numero.length >= 8 && numero.length <= 15)) return numero
      console.log('Número no válido, inténtalo de nuevo')
    }
  } finally {
    consola.close()
  }
}

const crearAutenticacion = async config => {
  if (config.autenticacion === 'sqlite') {
    return useSqliteAuthState({ dbPath: join(DATOS, 'auth.db'), passphrase: config.claveSqlite })
  }
  if (config.autenticacion === 'unico') {
    return useSingleFileAuthState(join(DATOS, 'auth.json'))
  }
  return useMultiFileAuthState(join(DATOS, 'sesion'))
}

export const iniciarBot = async (config, servicios) => {
  const { state, saveCreds } = await crearAutenticacion(config)
  const numeroBot = state.creds.account ? '' : await preguntarNumero()

  const conectar = async () => {
    const { version } = await fetchLatestBaileysVersion()
    const sock = makeWASocket({
      version,
      logger: servicios.logger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, servicios.logger)
      },
      browser: Browsers.ubuntu('Chrome'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: true,
      scheduledMessageStore: servicios.programados || undefined,
      getMessage: async key => (await servicios.store.loadMessage(key.remoteJid, key.id))?.message
    })

    sock.ev.on('creds.update', saveCreds)
    const limpiar = await prepararSocket(sock, config, servicios)
    let codigoPedido = false

    sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
      if (qr) {
        if (numeroBot && !state.creds.registered) {
          if (codigoPedido) return
          codigoPedido = true
          try {
            const propio = normalizePairingCode(config.codigoVinculacion) || undefined
            const codigo = await sock.requestPairingCode(numeroBot, propio)
            console.log(`\nCódigo de vinculación: ${formatPairingCode(codigo)}\n`)
          } catch (error) {
            codigoPedido = false
            console.log('No se pudo pedir el código:', error.message)
          }
        } else {
          console.log('\nEscanea este QR desde WhatsApp > Dispositivos vinculados\n')
          qrcode.generate(qr, { small: true })
        }
      }

      if (connection === 'open') {
        servicios.vigilante.notifyConnected()
        console.log(`Conectado como ${sock.user.id}. Escribe ${config.prefijo}menu`)
      }

      if (connection === 'close') {
        const codigo = lastDisconnect?.error?.output?.statusCode
        await limpiar()
        const decision = servicios.vigilante.decide(codigo)
        if (decision.action === 'stop') {
          console.log(`Sesión cerrada (${codigo}). Borra los datos de sesión en la carpeta data y vuelve a vincular.`)
          await servicios.cerrar()
          process.exit(1)
        }
        console.log(`Conexión cerrada (${codigo}). Reintentando en ${Math.round(decision.delayMs / 1000)}s`)
        await dormir(decision.delayMs)
        conectar().catch(error => {
          servicios.logger.error({ error }, 'no se pudo reconectar')
          process.exit(1)
        })
      }
    })
  }

  await conectar()
}
