import * as medios from '../medios.js'

const enlace = 'https://github.com/Neykoor/BaileysX'

const botonesBase = prefijo => [
  { text: 'Ping', id: `${prefijo}ping` },
  { text: 'Abrir repositorio', url: enlace },
  { text: 'Copiar código', copy: 'BAILEYS-8.0.9' }
]

const filas = prefijo => [
  { id: `${prefijo}ping`, rowId: `${prefijo}ping`, title: 'Ping', description: 'Latencia' },
  { id: `${prefijo}info`, rowId: `${prefijo}info`, title: 'Info', description: 'Datos del bot' }
]

export const interactivos = [
  {
    nombre: 'botones',
    desc: 'Botones de respuesta, enlace y copia',
    run: async c =>
      c.enviar({ text: 'Botones de prueba', footer: 'Baileys', buttons: botonesBase(c.config.prefijo) })
  },
  {
    nombre: 'botonesimagen',
    desc: 'Botones con imagen',
    run: async c =>
      c.enviar({
        image: medios.imagen(1),
        caption: 'Botones con imagen',
        footer: 'Baileys',
        buttons: botonesBase(c.config.prefijo)
      })
  },
  {
    nombre: 'listaboton',
    desc: 'Lista desplegable en botón',
    run: async c =>
      c.enviar({
        text: 'Lista desplegable',
        buttons: [{ text: 'Abrir lista', sections: [{ title: 'Opciones', rows: filas(c.config.prefijo) }] }]
      })
  },
  {
    nombre: 'lista',
    desc: 'Mensaje de lista clásico',
    run: async c =>
      c.enviar({
        title: 'Lista clásica',
        description: 'Elige una opción',
        buttonText: 'Ver opciones',
        footer: 'Baileys',
        sections: [{ title: 'Opciones', rows: filas(c.config.prefijo) }]
      })
  },
  {
    nombre: 'plantilla',
    desc: 'Botones de plantilla',
    run: async c =>
      c.enviar({
        text: 'Plantilla de prueba',
        footer: 'Baileys',
        templateButtons: [
          { text: 'Ping', id: `${c.config.prefijo}ping` },
          { text: 'Repositorio', url: enlace }
        ]
      })
  },
  {
    nombre: 'nativo',
    desc: 'Native flow con cabecera de imagen',
    run: async c =>
      c.enviar({
        image: medios.imagen(2),
        title: 'Native flow',
        caption: 'Prueba con cabecera',
        footer: 'Baileys',
        nativeFlow: botonesBase(c.config.prefijo)
      })
  },
  {
    nombre: 'carrusel',
    desc: 'Carrusel de tarjetas',
    run: async c =>
      c.enviar({
        cards: [0, 1, 2].map(tono => ({
          image: medios.imagen(tono),
          title: `Tarjeta ${tono + 1}`,
          caption: `Contenido ${tono + 1}`,
          footer: 'Baileys',
          nativeFlow: [{ text: 'Ping', id: `${c.config.prefijo}ping` }]
        }))
      })
  },
  {
    nombre: 'interactivo',
    desc: 'interactiveButtons en formato crudo',
    run: async c =>
      c.enviar({
        title: 'Interactivo',
        text: 'Botones crudos',
        footer: 'Baileys',
        interactiveButtons: [
          {
            name: 'quick_reply',
            buttonParamsJson: JSON.stringify({ display_text: 'Ping', id: `${c.config.prefijo}ping` })
          },
          { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: 'Abrir', url: enlace }) }
        ]
      })
  },
  {
    nombre: 'producto',
    desc: 'Tarjeta de producto',
    run: async c =>
      c.enviar({
        productMessage: {
          title: 'Producto de prueba',
          description: 'Generado por el bot',
          thumbnail: medios.imagen(3),
          productId: '1234567890',
          retailerId: 'PRUEBA-1',
          url: enlace,
          body: 'Producto de prueba',
          footer: 'Baileys',
          priceAmount1000: 99000,
          currencyCode: 'MXN',
          buttons: [
            { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: 'Ver', url: enlace }) }
          ]
        }
      })
  },
  {
    nombre: 'pago',
    desc: 'Solicitud de pago de prueba',
    owner: true,
    privado: true,
    run: async c =>
      c.enviar({
        requestPaymentMessage: {
          amount: 1000,
          currency: 'MXN',
          from: c.senderJid,
          note: 'Solicitud de prueba, no pagar'
        }
      })
  },
  {
    nombre: 'respuestas',
    desc: 'Simula respuestas a botones y listas',
    owner: true,
    run: async c => {
      await c.enviar({ buttonReply: { displayText: 'Sí', id: 'si', index: 0 }, type: 'plain' })
      await c.enviar({ buttonReply: { displayText: 'Sí', id: 'si', index: 0 }, type: 'template' })
      await c.enviar({
        listReply: { title: 'Opción 1', listType: 1, singleSelectReply: { selectedRowId: 'opcion1' } }
      })
      await c.enviar({
        flowReply: { name: 'quick_reply', paramsJson: JSON.stringify({ id: 'si' }), text: 'Sí' }
      })
    }
  }
]
