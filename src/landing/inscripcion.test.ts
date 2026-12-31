// La página /inscripcion del sitio de la landing (H20): muestra la app en un marco.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

import { abrirPaginaConServidor, servidorEnMemoria } from '../test/pagina-de-ingreso.ts'
import { prepararLanding } from './preparar-landing.ts'

const PAGINA = readFileSync(new URL('./inscripcion/index.html', import.meta.url), 'utf8')
// Ficticia: la dirección real se conoce al publicar la app.
const DIRECCION_DE_APP_DE_PRUEBA = 'https://script.google.com/macros/s/IdDeImplementacionDePrueba/exec'

function abrirInscripcion(): Document {
  return new JSDOM(prepararLanding(PAGINA, DIRECCION_DE_APP_DE_PRUEBA), {
    runScripts: 'dangerously',
  }).window.document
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

// Lo que la página de ingreso manda, al abrirse, a la página que la muestra.
async function avisoDeLaApp(): Promise<unknown> {
  const { window } = abrirPaginaConServidor(servidorEnMemoria({}))
  return new Promise((recibir) => {
    // Sin aviso, la prueba falla en lugar de esperar para siempre.
    const limite = setTimeout(() => recibir('la app no avisó'), 1000)
    window.addEventListener('message', (evento) => {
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

test('muestra la app en un marco que se abre sin las cuentas de Google del navegador', () => {
  const document = abrirInscripcion()

  const marcos = [...document.querySelectorAll('iframe')]

  assert.equal(marcos.length, 1)
  assert.equal(marcos[0]?.src, DIRECCION_DE_APP_DE_PRUEBA)
  // Con varias cuentas de Google abiertas, Google no abre la app (Joel, 31/12). Con
  // credentialless, el marco no lleva las cuentas del navegador.
  assert.ok(marcos[0]?.hasAttribute('credentialless'), 'falta credentialless en el marco')
})
