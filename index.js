import { cargarConfig } from './src/config.js'
import { crearServicios } from './src/servicios.js'
import { iniciarBot } from './src/conexion.js'

const config = await cargarConfig()
const servicios = await crearServicios(config)

let cerrando = false

const apagar = async () => {
  if (cerrando) return
  cerrando = true
  console.log('\nCerrando bot...')
  await servicios.cerrar()
  process.exit(0)
}

process.on('SIGINT', apagar)
process.on('SIGTERM', apagar)
process.on('unhandledRejection', error => servicios.logger.error({ error }, 'promesa sin capturar'))

await iniciarBot(config, servicios)
