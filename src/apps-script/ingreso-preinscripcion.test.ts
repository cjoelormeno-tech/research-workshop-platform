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

function elegirComprobante(dom: JSDOM, valor: 'boleta' | 'factura'): void {
  const opcion = dom.window.document.querySelector<HTMLInputElement>(
    `#formulario-de-recibo input[value="${valor}"]`,
  )!
  opcion.checked = true
  opcion.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
}

function escribir(dom: JSDOM, id: string, valor: string): void {
  dom.window.document.querySelector<HTMLInputElement>(`#${id}`)!.value = valor
}

test('con factura, la página pide RUC, razón social y dirección fiscal y los envía', () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorHastaElRecibo((datos) => {
      recibidos.push(datos)
      return { confirmado: false, mensaje: '' }
    }),
  )
  llegarALosDocumentos(dom)
  const datosDeLaFactura = dom.window.document.querySelector<HTMLElement>('#datos-de-la-factura')
  const conBoleta = datosDeLaFactura?.hidden

  elegirComprobante(dom, 'factura')
  const conFactura = datosDeLaFactura?.hidden
  escribir(dom, 'ruc', '20000000001')
  escribir(dom, 'razon-social', 'Empresa Ficticia S.A.C.')
  escribir(dom, 'direccion-fiscal', 'Av. Inventada 123, Lima')
  pedirElRecibo(dom)

  assert.equal(conBoleta, true, 'con boleta no se ven')
  assert.equal(conFactura, false)
  const largos = ['ruc', 'razon-social', 'direccion-fiscal'].map(
    (id) => dom.window.document.querySelector<HTMLInputElement>(`#${id}`)?.maxLength,
  )
  assert.deepEqual(largos, [11, 150, 150])
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    {
      sesion: 'sesion-ficticia-1',
      comprobante: 'factura',
      ruc: '20000000001',
      razonSocial: 'Empresa Ficticia S.A.C.',
      direccionFiscal: 'Av. Inventada 123, Lima',
    },
  ])
  dom.window.close()
})

// Lo que responde confirmarPreinscripcion cuando confirma (H8).
const PREINSCRIPCION_CONFIRMADA = {
  confirmado: true,
  mensaje:
    'Confirmamos tu preinscripción. En un plazo máximo de 1 día hábil te enviaremos a tu correo tu recibo de pago.',
}

test('al confirmar, la página deja los documentos y muestra que la preinscripción está confirmada', () => {
  const dom = abrirPaginaConServidor(servidorHastaElRecibo(() => PREINSCRIPCION_CONFIRMADA))
  const { document } = dom.window
  llegarALosDocumentos(dom)

  pedirElRecibo(dom)

  const seccion = document.querySelector<HTMLElement>('#preinscripcion-confirmada')
  assert.equal(document.querySelector<HTMLElement>('#subir-documentos')?.hidden, true)
  assert.equal(seccion?.hidden, false)
  assert.equal(seccion?.querySelector('h2')?.textContent, 'Tu preinscripción está confirmada')
  assert.equal(
    document.querySelector('#mensaje-de-preinscripcion')?.textContent,
    PREINSCRIPCION_CONFIRMADA.mensaje,
  )
  dom.window.close()
})
