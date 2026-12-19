// H8 en la página: el egresado elige boleta o factura y pide su recibo.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  BIENVENIDA,
  CONFIRMACION_CON_DJ,
  DECLARACION_ACEPTADA,
  llegarALosDocumentos,
  servidorEnMemoria,
} from '../test/pagina-de-ingreso.ts'
import type { Responder } from '../test/pagina-de-ingreso.ts'

// Un servidor en el que el egresado llega a los documentos y pide su recibo.
function servidorHastaElRecibo(confirmarPreinscripcion: Responder) {
  return servidorEnMemoria({
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
    confirmarPreinscripcion,
  })
}

function pedirElRecibo(dom: JSDOM): void {
  dom.window.document.querySelector<HTMLFormElement>('#formulario-de-recibo')!.requestSubmit()
}

test('en el paso de documentos, la página ofrece boleta o factura y el botón "Documentación lista, emitir recibo"', () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorHastaElRecibo((datos) => {
      recibidos.push(datos)
      return { confirmado: false, mensaje: '' }
    }),
  )
  llegarALosDocumentos(dom)
  const formulario = dom.window.document.querySelector<HTMLFormElement>('#formulario-de-recibo')

  pedirElRecibo(dom)

  const opciones = [...(formulario?.querySelectorAll<HTMLInputElement>('input[name="comprobante"]') ?? [])]
  assert.deepEqual(
    opciones.map((opcion) => ({ valor: opcion.value, elegida: opcion.checked })),
    [
      { valor: 'boleta', elegida: true },
      { valor: 'factura', elegida: false },
    ],
  )
  assert.equal(
    formulario?.querySelector('button')?.textContent,
    'Documentación lista, emitir recibo',
  )
  assert.equal(formulario?.closest<HTMLElement>('section')?.hidden, false)
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    { sesion: 'sesion-ficticia-1', comprobante: 'boleta' },
  ])
  dom.window.close()
})
