// La página /inscripcion del sitio de la landing (H20): muestra la app en un marco.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

import { prepararLanding } from './preparar-landing.ts'

const PAGINA = readFileSync(new URL('./inscripcion/index.html', import.meta.url), 'utf8')
// Ficticia: la dirección real se conoce al publicar la app.
const DIRECCION_DE_APP_DE_PRUEBA = 'https://script.google.com/macros/s/IdDeImplementacionDePrueba/exec'

test('muestra la app en un marco que se abre sin las cuentas de Google del navegador', () => {
  const { document } = new JSDOM(prepararLanding(PAGINA, DIRECCION_DE_APP_DE_PRUEBA)).window

  const marcos = [...document.querySelectorAll('iframe')]

  assert.equal(marcos.length, 1)
  assert.equal(marcos[0]?.src, DIRECCION_DE_APP_DE_PRUEBA)
  // Con varias cuentas de Google abiertas, Google no abre la app (Joel, 31/12). Con
  // credentialless, el marco no lleva las cuentas del navegador.
  assert.ok(marcos[0]?.hasAttribute('credentialless'), 'falta credentialless en el marco')
})
