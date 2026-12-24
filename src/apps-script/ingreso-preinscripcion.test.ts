// H8 en la página: el egresado elige boleta o factura y pide su recibo.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import {
  abrirPaginaConServidor,
  BIENVENIDA,
  CONFIRMACION_CON_DJ,
  confirmar,
  DECLARACION_ACEPTADA,
  ingresar,
  llegarALosDocumentos,
  servidorEnMemoria,
  textoDe,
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

test('"Terminar" cierra la sesión y muestra una pantalla de agradecimiento sin datos del egresado', () => {
  // En una computadora compartida, quien llegue después no ve ni usa lo del egresado anterior.
  const cerradas: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      confirmarDatos: () => CONFIRMACION_CON_DJ,
      aceptarDeclaracion: () => DECLARACION_ACEPTADA,
      confirmarPreinscripcion: () => PREINSCRIPCION_CONFIRMADA,
      cerrarSesion: (datos) => {
        cerradas.push(datos)
        return { cerrado: true }
      },
    }),
  )
  const { document } = dom.window
  const terminar = document.querySelector<HTMLButtonElement>('#terminar')
  const antesDeIngresar = terminar?.hidden
  llegarALosDocumentos(dom)
  pedirElRecibo(dom)
  const conLaSesion = terminar?.hidden

  terminar?.click()

  assert.deepEqual([antesDeIngresar, conLaSesion, terminar?.hidden], [true, false, true])
  assert.deepEqual(JSON.parse(JSON.stringify(cerradas)), [{ sesion: 'sesion-ficticia-1' }])
  const ocultas = ['confirmar-datos', 'declaracion-jurada', 'subir-documentos', 'preinscripcion-confirmada']
  assert.deepEqual(
    ocultas.map((id) => document.querySelector<HTMLElement>(`#${id}`)?.hidden),
    [true, true, true, true],
  )
  // H17 (Joel, 24/12, punto 2): en lugar del ingreso, una pantalla de agradecimiento.
  const agradecimiento = document.querySelector<HTMLElement>('#agradecimiento')
  assert.equal(agradecimiento?.hidden, false)
  assert.equal(agradecimiento?.querySelector('h2')?.textContent, '¡Gracias!')
  assert.doesNotMatch(document.body.textContent ?? '', /Egresada de Prueba|example\.com|sesion-ficticia/)
  assert.equal(document.querySelector<HTMLFormElement>('#formulario-de-ingreso')?.hidden, true)
  dom.window.close()
})

// Lo que responde ingresarALaApp a quien ya se preinscribió (Joel, 19/12, P6).
const BIENVENIDA_PREINSCRITA = {
  ...BIENVENIDA,
  preinscrito: true,
  mensaje:
    'Bienvenido(a), Egresada de Prueba. Tu preinscripción está confirmada: pronto recibirás tu recibo de pago.',
}

test('al volver a entrar ya preinscrito, la página muestra el estado y solo el cambio de correo y celular', () => {
  const dom = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA_PREINSCRITA,
      confirmarDatos: () => ({
        confirmado: true,
        preinscrito: true,
        mensaje: 'Gracias. Guardamos tu correo y tu celular.',
      }),
    }),
  )
  const { document } = dom.window
  const seccion = document.querySelector<HTMLElement>('#confirmar-datos')

  const enlace = document.querySelector<HTMLButtonElement>('#cambiar-contacto')
  const antesDeIngresar = enlace?.hidden

  ingresar(dom, '00000000', '15/03/1990')
  // H17 (Joel, 24/12, punto 6): primero su estado y un enlace pequeño arriba; el
  // formulario, solo si lo pulsa.
  const alEntrar = {
    mensaje: textoDe(dom, 'mensaje'),
    enlace: enlace?.hidden === false ? enlace.textContent?.trim() : undefined,
    seccionOculta: seccion?.hidden,
  }
  enlace?.click()
  const alPulsarElEnlace = {
    titulo: seccion?.querySelector('h2')?.textContent,
    nombresOcultos: document.querySelector<HTMLElement>('#campos-de-nombres')?.hidden,
    seccionOculta: seccion?.hidden,
    enlaceOculto: enlace?.hidden,
  }
  confirmar(dom, { 'correo-personal': 'correo-nuevo@example.com' })

  assert.equal(antesDeIngresar, true)
  assert.deepEqual(alEntrar, {
    mensaje: BIENVENIDA_PREINSCRITA.mensaje,
    enlace: '¿Cambió tu correo o tu celular? Actualízalo',
    seccionOculta: true,
  })
  assert.deepEqual(alPulsarElEnlace, {
    titulo: 'Actualiza tu correo o tu celular',
    nombresOcultos: true,
    seccionOculta: false,
    enlaceOculto: true,
  })
  assert.equal(textoDe(dom, 'mensaje-de-datos'), 'Gracias. Guardamos tu correo y tu celular.')
  assert.equal(document.querySelector<HTMLElement>('#declaracion-jurada')?.hidden, true)
  dom.window.close()
})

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
