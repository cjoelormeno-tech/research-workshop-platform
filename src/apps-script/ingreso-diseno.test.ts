// H17 en la página: el diseño con la guía de USMP Virtual (Joel, 24/12).
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import { elegirArchivo, esperarHasta } from '../test/archivos-en-la-pagina.ts'
import {
  abrirPaginaConServidor,
  aceptar,
  BIENVENIDA,
  ingresar,
  confirmar,
  CONFIRMACION_CON_DJ,
  continuarAlRecibo,
  DECLARACION_ACEPTADA,
  pedirElRecibo,
  servidorEnMemoria,
  subirEnLaPagina,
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
  let archivos = 0
  const archivosRecibidos = () => archivos
  const nuevo = abrirPaginaConServidor(
    servidorEnMemoria({
      ingresarALaApp: () => BIENVENIDA,
      ...SERVIDOR_COMPLETO,
      subirDocumento: () => {
        archivos += 1
        return { subido: true, mensaje: 'Recibido.' }
      },
    }),
  )
  pantallas.ingreso = principalesALaVista(nuevo)
  ingresar(nuevo, '00000000', '15/03/1990')
  pantallas.datos = principalesALaVista(nuevo)
  confirmar(nuevo)
  pantallas.declaracion = principalesALaVista(nuevo)
  aceptar(nuevo, true)
  pantallas.documentos = principalesALaVista(nuevo)
  await subirEnLaPagina(nuevo, 'identidad', archivosRecibidos)
  await subirEnLaPagina(nuevo, 'firma', archivosRecibidos)
  continuarAlRecibo(nuevo)
  pantallas.pedirRecibo = principalesALaVista(nuevo)
  pedirElRecibo(nuevo)
  pantallas.preinscripcionConfirmada = principalesALaVista(nuevo)
  nuevo.window.document.querySelector<HTMLButtonElement>('#terminar')!.click()
  pantallas.agradecimiento = principalesALaVista(nuevo)
  nuevo.window.close()

  const esperandoSuRecibo = abrirPaginaConServidor(
    servidorEnMemoria({ ingresarALaApp: () => ({ ...BIENVENIDA, preinscrito: true }), ...SERVIDOR_COMPLETO }),
  )
  ingresar(esperandoSuRecibo, '00000000', '15/03/1990')
  pantallas.esperandoSuRecibo = principalesALaVista(esperandoSuRecibo)
  esperandoSuRecibo.window.close()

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
    documentos: ['Continuar'],
    pedirRecibo: ['Documentación lista, emitir recibo'],
    preinscripcionConfirmada: ['Terminar'],
    agradecimiento: ['Volver al inicio'],
    // La pantalla más común de un preinscrito: sin nada por hacer hasta que llegue el recibo.
    esperandoSuRecibo: ['Terminar'],
    // Ya preinscrito, cambiar su contacto es algo secundario (Joel, 24/12, punto 6), y
    // "Terminar" resalta cuando ya no queda la captura del pago por subir.
    conRecibo: ['Subir mi comprobante'],
    cambiandoSuContacto: ['Subir mi comprobante'],
    comprobanteSubido: ['Terminar'],
  })
})

test('la página usa la letra Poppins incrustada y el rojo de la marca en el botón principal', async () => {
  const dom = abrirPaginaConServidor(servidorEnMemoria({}))
  const { document, getComputedStyle } = dom.window

  // La misma letra de la landing, dentro de la página: no se descarga de otro sitio.
  const estilos = [...document.querySelectorAll('style')].map((estilo) => estilo.textContent).join('\n')
  for (const peso of [400, 700]) {
    const ruta = new URL(`../landing/fuentes/poppins-latin-${peso}-normal.woff2`, import.meta.url)
    const letra = (await readFile(ruta)).toString('base64')
    assert.ok(estilos.includes(`url(data:font/woff2;base64,${letra})`), `falta Poppins ${peso}`)
  }
  assert.match(getComputedStyle(document.body).fontFamily, /^Poppins,/)
  // El rojo de USMP Virtual (#bc1714) solo en el principal; el secundario va en blanco.
  const principal = document.querySelector('button.principal')!
  const secundario = document.querySelector('#formulario-de-identidad button')!
  assert.equal(getComputedStyle(principal).backgroundColor, 'rgb(188, 23, 20)')
  assert.equal(getComputedStyle(secundario).backgroundColor, 'rgb(255, 255, 255)')
  dom.window.close()
})

test('WhatsApp es un enlace secundario, no un botón grande', () => {
  const dom = abrirPaginaConServidor(servidorEnMemoria({}))
  const { document, getComputedStyle } = dom.window

  // Sigue siendo el único canal de atención (Joel, 12/12), pero no compite con la acción
  // principal: un enlace pequeño al pie, sin fondo de color.
  const whatsapp = document.querySelector<HTMLAnchorElement>('#whatsapp')!
  assert.equal(whatsapp.href, 'https://wa.me/51963896895')
  assert.equal(whatsapp.textContent?.trim(), '¿Dudas? Escríbenos por WhatsApp')
  assert.equal(getComputedStyle(whatsapp).backgroundColor, 'rgba(0, 0, 0, 0)')
  dom.window.close()
})

test('la cabecera muestra el logo blanco de USMP Virtual sobre una franja roja, como la landing', async () => {
  const dom = abrirPaginaConServidor(servidorEnMemoria({}))
  const { document, getComputedStyle } = dom.window
  const ruta = new URL('../landing/imagenes/logo-usmp-virtual-blanco.png', import.meta.url)
  const logoDeLaLanding = (await readFile(ruta)).toString('base64')

  // Va dentro de la página: Apps Script no sirve imágenes sueltas.
  const logo = document.querySelector<HTMLImageElement>('header img')
  assert.ok(logo, 'falta el logo en la cabecera')
  assert.equal(logo.src, `data:image/png;base64,${logoDeLaLanding}`)
  assert.equal(logo.alt, 'USMP Virtual')
  assert.equal(getComputedStyle(logo.closest('header')!).backgroundColor, 'rgb(188, 23, 20)')
  dom.window.close()
})
