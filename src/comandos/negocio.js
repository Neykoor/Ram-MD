import * as medios from '../medios.js'
import { numeroAJid, requerir, separar } from '../utiles.js'

export const negocio = [
  {
    nombre: 'catalogo',
    desc: 'Catálogo de un negocio',
    uso: '[número]',
    run: async c => {
      const jid = numeroAJid(c.args.join('')) || c.sock.user.id
      const { products } = await c.sock.getCatalog({ jid, limit: 10 })
      await c.responder(products.map(p => `${p.name} (${p.id})`).join('\n') || 'Catálogo vacío')
    }
  },
  {
    nombre: 'colecciones',
    desc: 'Colecciones de un negocio',
    uso: '[número]',
    run: async c => {
      const jid = numeroAJid(c.args.join('')) || c.sock.user.id
      const { collections } = await c.sock.getCollections(jid)
      await c.responder(collections.map(x => x.name).join('\n') || 'Sin colecciones')
    }
  },
  {
    nombre: 'crearproducto',
    desc: 'Crea un producto (Business)',
    uso: 'nombre | precio',
    owner: true,
    run: async c => {
      const [name = 'Producto de prueba', precio = '10'] = separar(c.resto)
      const producto = await c.sock.productCreate({
        name,
        description: 'Creado por el bot',
        price: Math.round(Number(precio) * 1000),
        currency: 'MXN',
        originCountryCode: 'MX',
        images: [medios.imagen(3)]
      })
      await c.responder(`Producto creado: ${producto.id}`)
    }
  },
  {
    nombre: 'borrarproducto',
    desc: 'Borra un producto (Business)',
    uso: 'id',
    owner: true,
    run: async c => {
      const resultado = await c.sock.productDelete([requerir(c.args[0], 'Indica el id')])
      await c.responder(`Eliminados: ${resultado.deleted}`)
    }
  },
  {
    nombre: 'direccion',
    desc: 'Dirección del perfil Business',
    uso: 'texto',
    owner: true,
    run: async c => {
      await c.sock.updateBussinesProfile({ address: requerir(c.resto, 'Escribe la dirección') })
      await c.responder('Listo ✅')
    }
  },
  {
    nombre: 'portada',
    desc: 'Pone o quita la portada Business',
    uso: '[quitar id]',
    owner: true,
    run: async c => {
      if (c.args[0] === 'quitar') {
        await c.sock.removeCoverPhoto(requerir(c.args[1], 'Indica el id'))
        await c.responder('Portada eliminada')
        return
      }
      const id = await c.sock.updateCoverPhoto(medios.imagen(1, 1280, 720))
      await c.responder(`Portada puesta. ID: ${id}`)
    }
  }
]
