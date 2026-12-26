import { dormir } from '../utiles.js'
import {
  pruebaFalso,
  pruebaGrabacion,
  pruebaIdempotencia,
  pruebaLimite,
  pruebaLlaveValor,
  pruebaReintento
} from './sistema.js'

const envios = {
  mensajes: [
    'texto', 'formato', 'mencion', 'citar', 'reaccion', 'editar', 'borrar', 'reenviar', 'ubicacion',
    'contacto', 'contactos', 'encuesta', 'resultado', 'evento', 'preview', 'escribiendo', 'leido'
  ],
  multimedia: [
    'imagen', 'video', 'gif', 'videonota', 'audio', 'notavoz', 'documento', 'sticker', 'stickeranimado',
    'paquete', 'album', 'vista'
  ],
  interactivos: [
    'botones', 'botonesimagen', 'listaboton', 'lista', 'plantilla', 'nativo', 'carrusel', 'interactivo',
    'producto'
  ],
  ricos: ['tabla', 'listarica', 'codigo', 'latex', 'html', 'rico']
}

const internas = c => ({
  limite: pruebaLimite,
  reintento: pruebaReintento,
  idempotencia: () => pruebaIdempotencia(c.servicios.idempotencia),
  socketfalso: pruebaFalso,
  grabacion: pruebaGrabacion,
  llavevalor: pruebaLlaveValor
})

export const probar = [
  {
    nombre: 'probar',
    alias: ['test'],
    desc: 'Prueba automática con reporte',
    uso: '[todo | mensajes | multimedia | interactivos | ricos | internas]',
    owner: true,
    run: async c => {
      const grupo = c.args[0]?.toLowerCase() || 'todo'
      const disponibles = [...Object.keys(envios), 'internas', 'todo']
      if (!disponibles.includes(grupo)) {
        await c.responder(`Opciones: ${disponibles.join(', ')}`)
        return
      }

      const reporte = []
      const medir = async (nombre, tarea) => {
        try {
          await tarea()
          reporte.push(`✅ ${nombre}`)
        } catch (error) {
          reporte.push(`❌ ${nombre}: ${error.message}`)
        }
      }

      await c.responder(`Iniciando pruebas: ${grupo}`)

      const nombres = grupo === 'todo' ? Object.values(envios).flat() : envios[grupo] || []
      for (const nombre of nombres) {
        await medir(nombre, () => c.correr(nombre, c))
        await dormir(1500)
      }

      if (grupo === 'todo' || grupo === 'internas') {
        for (const [nombre, tarea] of Object.entries(internas(c))) await medir(nombre, tarea)
      }

      const fallos = reporte.filter(linea => linea.startsWith('❌')).length
      await c.responder(
        `*Reporte*\n${reporte.length - fallos}/${reporte.length} sin error\n\n${reporte.join('\n')}\n\n` +
          '"Sin error" indica que la librería aceptó el envío. Revisa en el chat que cada mensaje se vea bien.'
      )
    }
  }
]
