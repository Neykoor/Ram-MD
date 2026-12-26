import { duracion } from '../utiles.js'

const porCategoria = lista =>
  lista.reduce((mapa, comando) => {
    mapa.set(comando.category, [...(mapa.get(comando.category) || []), comando])
    return mapa
  }, new Map())

export const general = [
  {
    nombre: 'menu',
    alias: ['help', 'ayuda'],
    desc: 'Lista de comandos',
    uso: '[categoría]',
    run: async c => {
      const { prefijo, nombre } = c.config
      const mapa = porCategoria(c.listar())
      const pedida = c.args[0]?.toLowerCase()

      if (mapa.has(pedida)) {
        const filas = mapa.get(pedida).map(x => `${prefijo}${x.name} ${x.usage || ''}\n   ${x.desc}`)
        await c.responder(`*${pedida.toUpperCase()}*\n\n${filas.join('\n')}`)
        return
      }

      const secciones = [...mapa].map(
        ([categoria, lista]) => `*${categoria.toUpperCase()}*\n${lista.map(x => `${prefijo}${x.name}`).join('  ')}`
      )
      await c.responder(
        `*${nombre}*\n\n${secciones.join('\n\n')}\n\nDetalle: ${prefijo}menu <categoría>\nPrueba automática: ${prefijo}probar`
      )
    }
  },
  {
    nombre: 'menubotones',
    desc: 'Menú con lista interactiva',
    run: async c => {
      const { prefijo, nombre } = c.config
      const filas = [...porCategoria(c.listar()).keys()].map(categoria => ({
        id: `${prefijo}menu ${categoria}`,
        rowId: `${prefijo}menu ${categoria}`,
        title: categoria
      }))
      await c.enviar({
        text: nombre,
        footer: 'Elige una categoría',
        buttons: [{ text: 'Categorías', sections: [{ title: 'Menú', rows: filas }] }]
      })
    }
  },
  {
    nombre: 'ping',
    desc: 'Mide la latencia',
    run: async c => {
      const inicio = Date.now()
      const enviado = await c.responder('pong 🏓')
      await c.sock.sendMessage(c.jid, { text: `pong 🏓 ${Date.now() - inicio} ms`, edit: enviado.key })
    }
  },
  {
    nombre: 'info',
    desc: 'Datos del bot y la conexión',
    run: async c => {
      const salud = c.sock.getHealth()
      await c.responder(
        [
          `*${c.config.nombre}*`,
          `Usuario: ${c.sock.user.id}`,
          `Estado: ${salud.status}`,
          `Activo: ${duracion(salud.uptimeMs)}`,
          `Conectado: ${duracion(salud.connectedForMs)}`,
          `Node: ${process.version}`,
          `Comandos: ${c.listar().length}`
        ].join('\n')
      )
    }
  }
]
