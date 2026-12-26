import { general } from './general.js'
import { mensajes } from './mensajes.js'
import { multimedia } from './multimedia.js'
import { interactivos } from './interactivos.js'
import { ricos } from './ricos.js'
import { estados } from './estados.js'
import { grupos } from './grupos.js'
import { comunidades } from './comunidades.js'
import { canales } from './canales.js'
import { perfil } from './perfil.js'
import { chats } from './chats.js'
import { negocio } from './negocio.js'
import { sistema } from './sistema.js'
import { probar } from './probar.js'

const categorias = {
  general,
  mensajes,
  multimedia,
  interactivos,
  ricos,
  estados,
  grupos,
  comunidades,
  canales,
  perfil,
  chats,
  negocio,
  sistema,
  pruebas: probar
}

export const comandos = Object.entries(categorias).flatMap(([categoria, lista]) =>
  lista.map(comando => ({ ...comando, categoria }))
)
