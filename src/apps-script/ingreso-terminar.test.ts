// H17 en la página: "Terminar" solo cuando al egresado no le queda nada por hacer en la
// visita (Joel, 24/12, punto 2).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  aceptar,
  BIENVENIDA,
  confirmar,
  CONFIRMACION_CON_DJ,
  DECLARACION_ACEPTADA,
  elegirComprobante,
  escribir,
  ingresar,
  llegarALosDocumentos,
  pedirElRecibo,
  PREINSCRIPCION_CONFIRMADA,
  servidorEnMemoria,
  servidorHastaLosDocumentos,
  textoDe,
  valorDe,
} from '../test/pagina-de-ingreso.ts'

// Un egresado que pide su recibo con factura y luego pulsa "Terminar".
function terminarDespuesDePedirFactura(): JSDOM {
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: () => DECLARACION_ACEPTADA,
      confirmarPreinscripcion: () => PREINSCRIPCION_CONFIRMADA,
      cerrarSesion: () => ({ cerrado: true }),
    }),
  )
  llegarALosDocumentos(dom)
  elegirComprobante(dom, 'factura')
  escribir(dom, 'ruc', '20000000001')
  escribir(dom, 'razon-social', 'Empresa Ficticia S.A.C.')
  escribir(dom, 'direccion-fiscal', 'Av. Inventada 123, Lima')
  pedirElRecibo(dom)
  dom.window.document.querySelector<HTMLButtonElement>('#terminar')?.click()
  return dom
}

function seVeTerminar(dom: JSDOM): boolean {
  return dom.window.document.querySelector<HTMLButtonElement>('#terminar')?.hidden === false
}

test('mientras le quedan pasos (datos, DJ y documentos), el egresado no ve "Terminar"', () => {
  const dom = abrirPaginaConServidor(servidorHastaLosDocumentos())

  ingresar(dom, '00000000', '15/03/1990')
  const enSusDatos = seVeTerminar(dom)
  confirmar(dom)
  const enLaDeclaracion = seVeTerminar(dom)
  aceptar(dom, true)

  assert.deepEqual(
    { enSusDatos, enLaDeclaracion, enLosDocumentos: seVeTerminar(dom) },
    { enSusDatos: false, enLaDeclaracion: false, enLosDocumentos: false },
  )
  dom.window.close()
})

test('al volver a entrar ya preinscrito, aparece "Terminar"', () => {
  // Con el recibo por llegar, el comprobante en revisión o ya inscrito: ya no tiene pasos
  // en esta visita, o solo subir la captura de su pago.
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({ ingresarALaApp: () => ({ ...BIENVENIDA, preinscrito: true }) }),
  )

  ingresar(dom, '00000000', '15/03/1990')

  assert.equal(seVeTerminar(dom), true)
  dom.window.close()
})

test('"Volver al inicio" deja el ingreso vacío, listo para otra persona', () => {
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => ({ ...BIENVENIDA, preinscrito: true }),
      cerrarSesion: () => ({ cerrado: true }),
    }),
  )
  const { document } = dom.window
  ingresar(dom, '00000000', '15/03/1990')
  document.querySelector<HTMLButtonElement>('#terminar')?.click()

  document.querySelector<HTMLButtonElement>('#volver-al-inicio')?.click()

  const ingreso = document.querySelector<HTMLFormElement>('#formulario-de-ingreso')
  assert.equal(document.querySelector<HTMLElement>('#agradecimiento')?.hidden, true)
  assert.equal(ingreso?.hidden, false)
  assert.deepEqual([valorDe(dom, 'documento'), valorDe(dom, 'fecha-de-nacimiento')], ['', ''])
  assert.equal(textoDe(dom, 'mensaje'), '')
  dom.window.close()
})

test('"Terminar" deja vacíos los campos que escribió el egresado y no deja a la vista el enlace de cambio de contacto', () => {
  // Una computadora compartida: quien llegue después no ve sus nombres, su correo ni su RUC.
  const dom = terminarDespuesDePedirFactura()
  const { document } = dom.window

  const escritos = [...document.querySelectorAll<HTMLInputElement>('input:not([type="radio"])')]
    .filter((campo) => (campo.type === 'checkbox' ? campo.checked : campo.value !== ''))
    .map((campo) => campo.id)
  assert.deepEqual(escritos, [])
  dom.window.close()

  const preinscrito = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => ({ ...BIENVENIDA, preinscrito: true }),
      cerrarSesion: () => ({ cerrado: true }),
    }),
  )
  ingresar(preinscrito, '00000000', '15/03/1990')
  preinscrito.window.document.querySelector<HTMLButtonElement>('#terminar')?.click()
  assert.equal(preinscrito.window.document.querySelector<HTMLElement>('#cambiar-contacto')?.hidden, true)
  preinscrito.window.close()
})

test('"Terminar" deja el recibo como al inicio: con boleta y sin los campos de factura a la vista', () => {
  const dom = terminarDespuesDePedirFactura()
  const { document } = dom.window

  const elegido = document.querySelector<HTMLInputElement>('#formulario-de-recibo input:checked')?.value
  const factura = document.querySelector<HTMLElement>('#datos-de-la-factura')?.hidden
  assert.deepEqual({ elegido, factura }, { elegido: 'boleta', factura: true })
  dom.window.close()
})

test('si la sesión vence, la página borra lo del egresado antes de volver al ingreso', () => {
  // Revisión de seguridad (24/12): la siguiente persona veía el RUC y la razón social del
  // anterior al llegar a "Pide tu recibo". Un RUC que empieza con 10 lleva el DNI.
  const VENCIDA = { sesionVencida: true, mensaje: 'Tu sesión venció. Vuelve a ingresar.' }
  let pedidos = 0
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: () => DECLARACION_ACEPTADA,
      confirmarPreinscripcion: () => (pedidos++ === 0 ? VENCIDA : PREINSCRIPCION_CONFIRMADA),
    }),
  )
  const { document } = dom.window
  llegarALosDocumentos(dom)
  elegirComprobante(dom, 'factura')
  escribir(dom, 'ruc', '10000000001')
  escribir(dom, 'razon-social', 'Egresada de Prueba Ficticia')
  pedirElRecibo(dom)
  const alVencer = textoDe(dom, 'mensaje')

  llegarALosDocumentos(dom)

  assert.equal(alVencer, VENCIDA.mensaje)
  assert.deepEqual(
    {
      ruc: valorDe(dom, 'ruc'),
      razonSocial: valorDe(dom, 'razon-social'),
      factura: document.querySelector<HTMLElement>('#datos-de-la-factura')?.hidden,
    },
    { ruc: '', razonSocial: '', factura: true },
  )
  dom.window.close()
})
