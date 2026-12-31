// La página /inscripcion del sitio de la landing (H20): muestra la app en un marco.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'
import type { DOMWindow } from 'jsdom'

import { paginaDeIngreso } from '../empaquetado/empaquetar.ts'
import { prepararLanding } from './preparar-landing.ts'

const PAGINA = readFileSync(new URL('./inscripcion/index.html', import.meta.url), 'utf8')
// Ficticia: la dirección real se conoce al publicar la app.
const DIRECCION_DE_APP_DE_PRUEBA = 'https://script.google.com/macros/s/IdDeImplementacionDePrueba/exec'

function abrirInscripcion(): Document {
  return abrirInscripcionConReloj().documento
}

// La página con un reloj propio, que avanza solo cuando la prueba lo dice.
function abrirInscripcionConReloj() {
  let ahora = 0
  let pendientes: { cuando: number; accion: () => void }[] = []
  const { window } = new JSDOM(prepararLanding(PAGINA, DIRECCION_DE_APP_DE_PRUEBA), {
    runScripts: 'dangerously',
    beforeParse(ventana) {
      Object.assign(ventana, {
        setTimeout: (accion: () => void, espera: number) =>
          pendientes.push({ cuando: ahora + espera, accion }),
      })
    },
  })
  return {
    documento: window.document,
    pasarSegundos(segundos: number) {
      ahora += segundos * 1000
      const vencidos = pendientes.filter(({ cuando }) => cuando <= ahora)
      pendientes = pendientes.filter(({ cuando }) => cuando > ahora)
      for (const { accion } of vencidos) accion()
    },
  }
}

// Llega a la página un mensaje, como el que manda la app desde el marco.
function recibirMensaje(documento: Document, data: unknown): void {
  const ventana = documento.defaultView
  assert.ok(ventana)
  ventana.dispatchEvent(new ventana.MessageEvent('message', { data }))
}

test('mientras abre la app, dice "Abriendo la inscripción…" con una ruedita', () => {
  const documento = abrirInscripcion()

  const abriendo = documento.querySelector<HTMLElement>('[role="status"]')

  // Apps Script puede tardar unos segundos: así no parece que no pasó nada (Nielsen 1).
  assert.equal(abriendo?.textContent?.trim(), 'Abriendo la inscripción…')
  assert.equal(abriendo?.hidden, false)
  assert.ok(abriendo?.querySelector('.ruedita'), 'falta la ruedita')
})

// Un marco vacío dentro de esa ventana.
function marcoDentroDe(ventana: DOMWindow): DOMWindow {
  ventana.document.write('<iframe></iframe>')
  ventana.document.close()
  return ventana.document.querySelector('iframe')?.contentWindow as unknown as DOMWindow
}

// Lo que la página de ingreso manda, al abrirse, a la página que la muestra. Como en Google:
// /inscripcion muestra el marco de Apps Script, y dentro de ese va la página de ingreso.
async function avisoDeLaApp(): Promise<unknown> {
  const { window: inscripcion } = new JSDOM('', { runScripts: 'dangerously' })
  const app = marcoDentroDe(marcoDentroDe(inscripcion))
  app.document.write(await paginaDeIngreso())
  app.document.close()
  return new Promise((recibir) => {
    // Sin aviso, la prueba falla en lugar de esperar para siempre.
    const limite = setTimeout(() => recibir('la app no avisó'), 1000)
    inscripcion.addEventListener('message', (evento) => {
      clearTimeout(limite)
      recibir(evento.data)
    })
  })
}

test('la página de ingreso avisa que ya abrió a la página que la muestra', async () => {
  assert.equal(await avisoDeLaApp(), 'inscripcion-abierta')
})

test('cuando la app avisa que abrió, "Abriendo la inscripción…" se quita', async () => {
  const documento = abrirInscripcion()
  const abriendo = documento.querySelector<HTMLElement>('#abriendo')

  // Google manda sus propios mensajes: esos no cuentan.
  recibirMensaje(documento, 'otro mensaje')
  assert.equal(abriendo?.hidden, false)

  recibirMensaje(documento, await avisoDeLaApp())
  assert.equal(abriendo?.hidden, true)
})

test('si en 10 segundos la app no abrió, sugiere la ventana de incógnito y ofrece el WhatsApp', () => {
  const { documento, pasarSegundos } = abrirInscripcionConReloj()
  const abriendo = documento.querySelector<HTMLElement>('#abriendo')
  const noAbre = documento.querySelector<HTMLElement>('#no-abre')
  assert.equal(noAbre?.hidden, true, 'mientras abre, no se ve')

  pasarSegundos(9)
  assert.equal(noAbre?.hidden, true, 'antes de los 10 segundos, no se ve')

  pasarSegundos(1)
  // Deja de tapar el marco: ahí puede estar el error de Google, o la app sin su aviso.
  assert.equal(abriendo?.hidden, true)
  assert.equal(noAbre?.hidden, false)
  assert.equal(noAbre?.getAttribute('role'), 'alert')
  const texto = noAbre?.textContent?.replace(/\s+/g, ' ') ?? ''
  assert.match(texto, /varias cuentas de Google abiertas/)
  assert.match(texto, /ventana de incógnito/)
  const whatsapp = noAbre?.querySelector('a')
  assert.equal(whatsapp?.href, 'https://wa.me/51963896895')
  // Se abre aparte: el egresado no pierde esta página.
  assert.equal(whatsapp?.target, '_blank')
  assert.equal(whatsapp?.rel, 'noopener noreferrer')
})

test('si la app abrió a tiempo, el aviso de incógnito no aparece', async () => {
  const { documento, pasarSegundos } = abrirInscripcionConReloj()

  recibirMensaje(documento, await avisoDeLaApp())
  pasarSegundos(10)

  assert.equal(documento.querySelector<HTMLElement>('#no-abre')?.hidden, true)
})

test('si la app abre después de los 10 segundos, el aviso de incógnito se quita', async () => {
  const { documento, pasarSegundos } = abrirInscripcionConReloj()
  const noAbre = documento.querySelector<HTMLElement>('#no-abre')

  pasarSegundos(10)
  assert.equal(noAbre?.hidden, false)
  recibirMensaje(documento, await avisoDeLaApp())

  // Con un internet lento, la app abrió tarde pero bien.
  assert.equal(noAbre?.hidden, true)
})

test('muestra la app en un marco que se abre sin las cuentas de Google del navegador', () => {
  const document = abrirInscripcion()

  const marcos = [...document.querySelectorAll('iframe')]

  assert.equal(marcos.length, 1)
  assert.equal(marcos[0]?.src, DIRECCION_DE_APP_DE_PRUEBA)
  // Con varias cuentas de Google abiertas, Google no abre la app (Joel, 31/12). Con
  // credentialless, el marco no lleva las cuentas del navegador.
  assert.ok(marcos[0]?.hasAttribute('credentialless'), 'falta credentialless en el marco')
})
