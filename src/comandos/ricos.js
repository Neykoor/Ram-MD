import { RichSubMessageType } from 'baileys'

export const ricos = [
  {
    nombre: 'tabla',
    desc: 'Tabla enriquecida',
    run: async c =>
      c.sock.sendTable(
        c.jid,
        'Versiones',
        ['Paquete', 'Versión'],
        [
          ['baileys', '8.0.9-rc19'],
          ['node', process.version]
        ],
        c.m,
        { headerText: 'Tabla de prueba', footer: 'Baileys' }
      )
  },
  {
    nombre: 'listarica',
    desc: 'Lista enriquecida',
    run: async c => c.sock.sendList(c.jid, 'Pendientes', ['Conectar', 'Enviar', 'Recibir'], c.m)
  },
  {
    nombre: 'codigo',
    desc: 'Bloque de código resaltado',
    uso: '[código]',
    run: async c =>
      c.sock.sendCodeBlock(
        c.jid,
        c.resto || 'const saludo = nombre => `Hola ${nombre}`\nconsole.log(saludo("Baileys"))',
        c.m,
        { language: 'javascript' }
      )
  },
  {
    nombre: 'latex',
    desc: 'Expresión LaTeX',
    run: async c =>
      c.sock.sendLatex(c.jid, c.m, {
        text: 'Energía',
        expressions: [{ latexExpression: 'E = mc^2' }]
      })
  },
  {
    nombre: 'html',
    desc: 'Contenido HTML enriquecido',
    run: async c =>
      c.sock.sendRichHtml(
        c.jid,
        'Prueba HTML',
        '<main style="font-family:sans-serif;padding:16px"><h2>Baileys</h2><p>HTML enviado por el bot.</p></main>',
        c.m
      )
  },
  {
    nombre: 'rico',
    desc: 'Mensaje enriquecido por partes',
    run: async c =>
      c.sock.sendRichMessage(
        c.jid,
        [
          { messageType: RichSubMessageType.TEXT, messageText: 'Primera parte' },
          { messageType: RichSubMessageType.TEXT, messageText: 'Segunda parte' }
        ],
        c.m
      )
  }
]
