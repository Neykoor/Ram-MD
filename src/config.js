import { readFile } from 'node:fs/promises'
import { soloDigitos } from './utiles.js'

export const cargarConfig = async () => {
  const archivo = new URL('../config.json', import.meta.url)
  const config = JSON.parse(await readFile(archivo, 'utf-8'))
  return {
    ...config,
    prefijo: config.prefijo || '.',
    numeroBot: soloDigitos(process.env.BOT_NUMERO || config.numeroBot),
    owners: (config.owners || []).map(soloDigitos).filter(Boolean),
    claveSqlite: process.env.BOT_CLAVE_SQLITE || undefined,
    tokenGateway: process.env.BOT_TOKEN || undefined
  }
}
