// H17 en la página: el diseño con la guía de USMP Virtual (Joel, 24/12).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import { elegirArchivo, esperarHasta } from '../test/archivos-en-la-pagina.ts'
import {
  abrirPaginaConServidor,
  BIENVENIDA,
  ingresar,
  confirmar,
  CONFIRMACION_CON_DJ,
  DECLARACION_ACEPTADA,
  servidorEnMemoria,
} from '../test/pagina-de-ingreso.ts'

// Los botones principales que se ven: sin el atributo hidden en ellos ni en lo que los
// contiene.
function principalesALaVista(dom: JSDOM): string[] {
  const botones = [...dom.window.document.querySelectorAll<HTMLButtonElement>('button.principal')]
  const seVe = (elemento: Element | null): boolean =>
    elemento === null || (!(elemento as HTMLElement).hidden && seVe(elemento.parentElement))
  return botones.filter(seVe).map((boton) => boton.textContent?.trim() ?? '')
}

const SERVIDOR_COMPLETO = {
  confirmarDatos: () => CONFIRMACION_CON_DJ,
  aceptarDeclaracion: () => DECLARACION_ACEPTADA,
  confirmarPreinscripcion: () => ({ confirmado: true, mensaje: 'Confirmamos tu preinscripción.' }),
  subirComprobanteDePago: () => ({ subido: true, mensaje: 'Recibimos la captura de tu pago.' }),
  cerrarSesion: () => ({ cerrado: true }),
}

test('cada pantalla tiene un solo botón principal', async () => {
  // Hick y Von Restorff: una sola acción resalta; las demás son secundarias.
  const pantallas: Record<string, string[]> = {}
  const nuevo = abrirPaginaConServidor(
    servidorEnMemoria({ ingresarALaApp: () => BIENVENIDA, ...SERVIDOR_COMPLETO }),
  )
  pantallas.ingreso = principalesALaVista(nuevo)
  ingresar(nuevo, '00000000', '15/03/1990')
  pantallas.datos = principalesALaVista(nuevo)
  confirmar(nuevo)
  pantallas.declaracion = principalesALaVista(nuevo)
  nuevo.window.document.querySelector<HTMLInputElement>('#acepto')!.checked = true
  nuevo.window.document.querySelector<HTMLFormElement>('#formulario-de-declaracion')!.requestSubmit()
  pantallas.documentos = principalesALaVista(nuevo)
  nuevo.window.document.querySelector<HTMLFormElement>('#formulario-de-recibo')!.requestSubmit()
  pantallas.preinscripcionConfirmada = principalesALaVista(nuevo)
  nuevo.window.document.querySelector<HTMLButtonElement>('#terminar')!.click()
  pantallas.agradecimiento = principalesALaVista(nuevo)
  nuevo.window.close()

  const conRecibo = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => ({ ...BIENVENIDA, preinscrito: true, puedeSubirComprobanteDePago: true }),
      ...SERVIDOR_COMPLETO,
    }),
  )
  ingresar(conRecibo, '00000000', '15/03/1990')
  pantallas.conRecibo = principalesALaVista(conRecibo)
  conRecibo.window.document.querySelector<HTMLButtonElement>('#cambiar-contacto')!.click()
  pantallas.cambiandoSuContacto = principalesALaVista(conRecibo)
  elegirArchivo(conRecibo, 'archivo-de-comprobante-de-pago', [0x89, 0x50, 0x4e, 0x47], 'pago.png', 'image/png')
  conRecibo.window.document.querySelector<HTMLFormElement>('#formulario-de-comprobante-de-pago')!.requestSubmit()
  const formulario = conRecibo.window.document.querySelector<HTMLFormElement>('#formulario-de-comprobante-de-pago')
  await esperarHasta(() => formulario?.hidden === true)
  pantallas.comprobanteSubido = principalesALaVista(conRecibo)
  conRecibo.window.close()

  assert.deepEqual(pantallas, {
    ingreso: ['Ingresar'],
    datos: ['Confirmar mis datos'],
    declaracion: ['Aceptar y continuar'],
    documentos: ['Documentación lista, emitir recibo'],
    preinscripcionConfirmada: ['Terminar'],
    agradecimiento: ['Volver al inicio'],
    // Ya preinscrito, cambiar su contacto es algo secundario (Joel, 24/12, punto 6), y
    // "Terminar" resalta cuando ya no queda la captura del pago por subir.
    conRecibo: ['Subir mi comprobante'],
    cambiandoSuContacto: ['Subir mi comprobante'],
    comprobanteSubido: ['Terminar'],
  })
})
