// H10: en la página del egresado, quien ya tiene recibo sube la captura de su pago.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  BIENVENIDA,
  ingresar,
  servidorEnMemoria,
} from '../test/pagina-de-ingreso.ts'
import type { Responder } from '../test/pagina-de-ingreso.ts'

// Lo que responde ingresarALaApp a quien ya tiene su recibo.
const BIENVENIDA_CON_RECIBO = {
  ...BIENVENIDA,
  preinscrito: true,
  puedeSubirComprobanteDePago: true,
  mensaje:
    'Bienvenido(a), Egresada de Prueba. Ya tienes tu recibo de pago: cuando pagues, sube aquí ' +
    'la captura de tu pago.',
}

// Y a quien se preinscribió y todavía espera su recibo.
const BIENVENIDA_SIN_RECIBO = {
  ...BIENVENIDA,
  preinscrito: true,
  mensaje:
    'Bienvenido(a), Egresada de Prueba. Tu preinscripción está confirmada: pronto recibirás tu ' +
    'recibo de pago.',
}

function seccionDelComprobante(dom: JSDOM) {
  return dom.window.document.querySelector<HTMLElement>('#subir-comprobante-de-pago')
}

function terminar(dom: JSDOM): void {
  dom.window.document.querySelector<HTMLButtonElement>('#terminar')?.click()
}

function servidorQueResponde(ingresarALaApp: Responder, otras: Record<string, Responder> = {}) {
  return servidorEnMemoria({ ingresarALaApp, cerrarSesion: () => ({ cerrado: true }), ...otras })
}

test('la página muestra "Sube tu comprobante de pago" solo a quien tiene recibo, y lo oculta al terminar', () => {
  // En una computadora compartida, quien llegue después no ve lo del egresado anterior.
  let bienvenida: unknown = BIENVENIDA_CON_RECIBO
  const dom = abrirPaginaConServidor(servidorQueResponde(() => bienvenida))
  const antesDeIngresar = seccionDelComprobante(dom)?.hidden

  ingresar(dom, '00000000', '15/03/1990')
  const conRecibo = seccionDelComprobante(dom)?.hidden
  const titulo = seccionDelComprobante(dom)?.querySelector('h2')?.textContent
  terminar(dom)
  const alTerminar = seccionDelComprobante(dom)?.hidden
  bienvenida = BIENVENIDA_SIN_RECIBO
  ingresar(dom, '00000001', '15/03/1990')

  assert.deepEqual(
    { antesDeIngresar, conRecibo, alTerminar, sinRecibo: seccionDelComprobante(dom)?.hidden },
    { antesDeIngresar: true, conRecibo: false, alTerminar: true, sinRecibo: true },
  )
  assert.equal(titulo, 'Sube tu comprobante de pago')
  dom.window.close()
})
