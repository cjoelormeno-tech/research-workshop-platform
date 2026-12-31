// H22 en la página: los avisos de que algo falta o falló llevan un icono de alerta al costado
// (Joel, 31/12), para que se distingan del resto del texto y el egresado no abandone.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import { elegirArchivo, esperarHasta } from '../test/archivos-en-la-pagina.ts'
import {
  abrirPaginaConServidor,
  aceptar,
  BIENVENIDA,
  confirmar,
  CONFIRMACION_CON_DJ,
  DECLARACION_ACEPTADA,
  ingresar,
  llegarALosDocumentos,
  pedirElRecibo,
  servidorEnMemoria,
  servidorHastaLosDocumentos,
  textoDe,
} from '../test/pagina-de-ingreso.ts'
import type { Responder } from '../test/pagina-de-ingreso.ts'

const PNG_FICTICIO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('firma ficticia')]

// Un servidor en el que el egresado llega a cada paso; funciones reemplaza las que se prueban.
function servidorConLosPasos(funciones: Record<string, Responder>) {
  return servidorEnMemoria({
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
    ...funciones,
  })
}

// Elige una imagen en ese selector, envía su formulario y espera a que aparezca la respuesta.
async function subirImagen(dom: JSDOM, selector: string, formulario: string, mensaje: string) {
  elegirArchivo(dom, selector, PNG_FICTICIO, 'imagen.png', 'image/png')
  dom.window.document.querySelector<HTMLFormElement>(`#${formulario}`)!.requestSubmit()
  await esperarHasta(() => !(textoDe(dom, mensaje) ?? '').startsWith('Subiendo'))
}

function tieneIcono(dom: JSDOM, id: string): boolean | undefined {
  return dom.window.document.querySelector(`#${id}`)?.classList.contains('alerta')
}

// La regla de la hoja de estilos cuyo selector es exactamente ese.
function reglaDeEstilo(dom: JSDOM, selector: string): CSSStyleRule | undefined {
  const reglas = [...dom.window.document.styleSheets].flatMap((hoja) => [...hoja.cssRules])
  return reglas.find((regla): regla is CSSStyleRule => 'selectorText' in regla && regla.selectorText === selector)
}

test('el aviso de "Continuar" sin documentos lleva el icono de alerta', () => {
  const dom = abrirPaginaConServidor(servidorHastaLosDocumentos())
  llegarALosDocumentos(dom)

  dom.window.document.querySelector<HTMLButtonElement>('#continuar-al-recibo')!.click()

  assert.equal(tieneIcono(dom, 'mensaje-de-documentos'), true)
  // Un triángulo con signo de exclamación en el rojo de la marca, al costado del texto. Solo
  // con texto: un aviso vacío no se ve.
  const icono = reglaDeEstilo(dom, '[aria-live].alerta:not(:empty)::before')
  assert.match(icono?.style.backgroundImage ?? '', /^url\("data:image\/svg\+xml,.*%23bc1714/)
  assert.equal(icono?.style.width, '1.5rem')
  assert.equal(icono?.style.height, '1.5rem')
  dom.window.close()
})

test('el aviso de un paso que no avanzó lleva el icono, y se quita cuando el paso avanza', async () => {
  const NO_AVANZA = 'Aviso ficticio de que algo falta.'
  const casos: { mensaje: string; abrir: () => Promise<JSDOM> }[] = [
    {
      mensaje: 'mensaje-de-datos',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ confirmarDatos: () => ({ confirmado: false, mensaje: NO_AVANZA }) }),
        )
        ingresar(dom, '00000000', '15/03/1990')
        confirmar(dom)
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-declaracion',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ aceptarDeclaracion: () => ({ aceptado: false, mensaje: NO_AVANZA }) }),
        )
        ingresar(dom, '00000000', '15/03/1990')
        confirmar(dom)
        aceptar(dom, false)
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-firma',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ subirDocumento: () => ({ subido: false, mensaje: NO_AVANZA }) }),
        )
        llegarALosDocumentos(dom)
        await subirImagen(dom, 'archivo-de-firma', 'formulario-de-firma', 'mensaje-de-firma')
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-descarga',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ descargarDeclaracion: () => ({ descargado: false, mensaje: NO_AVANZA }) }),
        )
        llegarALosDocumentos(dom)
        dom.window.document.querySelector<HTMLFormElement>('#formulario-de-descarga')!.requestSubmit()
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-recibo',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({
            confirmarPreinscripcion: () => ({ confirmado: false, mensaje: NO_AVANZA }),
          }),
        )
        llegarALosDocumentos(dom)
        pedirElRecibo(dom)
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-comprobante-de-pago',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({
            ingresarALaApp: () => ({ ...BIENVENIDA, preinscrito: true, puedeSubirComprobanteDePago: true }),
            subirComprobanteDePago: () => ({ subido: false, mensaje: NO_AVANZA }),
          }),
        )
        ingresar(dom, '00000000', '15/03/1990')
        await subirImagen(
          dom,
          'archivo-de-comprobante-de-pago',
          'formulario-de-comprobante-de-pago',
          'mensaje-de-comprobante-de-pago',
        )
        return dom
      },
    },
    {
      // La sesión venció: vuelve al ingreso con el aviso.
      mensaje: 'mensaje',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({
            confirmarDatos: () => ({ confirmado: false, sesionVencida: true, mensaje: NO_AVANZA }),
          }),
        )
        ingresar(dom, '00000000', '15/03/1990')
        confirmar(dom)
        return dom
      },
    },
  ]

  for (const { mensaje, abrir } of casos) {
    const dom = await abrir()
    assert.equal(textoDe(dom, mensaje), NO_AVANZA, mensaje)
    assert.equal(tieneIcono(dom, mensaje), true, mensaje)
    dom.window.close()
  }

  // La confirmación de un archivo subido no lleva el icono, aunque el intento anterior no
  // avanzara.
  let intentos = 0
  const dom = abrirPaginaConServidor(
    servidorConLosPasos({
      subirDocumento: () => {
        intentos += 1
        return intentos === 1
          ? { subido: false, mensaje: NO_AVANZA }
          : { subido: true, mensaje: 'Recibimos tu firma.' }
      },
    }),
  )
  llegarALosDocumentos(dom)
  await subirImagen(dom, 'archivo-de-firma', 'formulario-de-firma', 'mensaje-de-firma')
  await subirImagen(dom, 'archivo-de-firma', 'formulario-de-firma', 'mensaje-de-firma')
  assert.equal(textoDe(dom, 'mensaje-de-firma'), 'Recibimos tu firma.')
  assert.equal(tieneIcono(dom, 'mensaje-de-firma'), false)
  dom.window.close()
})

test('los avisos que da la página sin ir al servidor (archivo sin elegir, archivo pesado, sin conexión) llevan el icono', async () => {
  const sinConexion = () => {
    throw new Error('NetworkError: Connection failure due to HTTP 0')
  }
  const dom = abrirPaginaConServidor(servidorConLosPasos({ subirDocumento: sinConexion }))
  llegarALosDocumentos(dom)
  const { document } = dom.window
  // Sin un archivo elegido.
  document.querySelector<HTMLFormElement>('#formulario-de-identidad')!.requestSubmit()
  // Un archivo de más de 10 MB.
  const pesado = [...PNG_FICTICIO, ...new Array<number>(10 * 1024 * 1024).fill(0)]
  elegirArchivo(dom, 'archivo-de-firma', pesado, 'firma.png', 'image/png')
  document.querySelector<HTMLFormElement>('#formulario-de-firma')!.requestSubmit()
  const avisos = ['mensaje-de-identidad', 'mensaje-de-firma'].map((id) => tieneIcono(dom, id))
  // Sin conexión al subir.
  await subirImagen(dom, 'archivo-de-firma', 'formulario-de-firma', 'mensaje-de-firma')
  avisos.push(tieneIcono(dom, 'mensaje-de-firma'))
  dom.window.close()

  // Un archivo que no se pudo leer.
  const otra = abrirPaginaConServidor(servidorConLosPasos({}))
  class LectorQueFalla extends otra.window.EventTarget {
    readAsDataURL(): void {
      setTimeout(() => this.dispatchEvent(new otra.window.Event('error')))
    }
  }
  Object.defineProperty(otra.window, 'FileReader', { value: LectorQueFalla, configurable: true })
  llegarALosDocumentos(otra)
  await subirImagen(otra, 'archivo-de-firma', 'formulario-de-firma', 'mensaje-de-firma')
  avisos.push(tieneIcono(otra, 'mensaje-de-firma'))
  otra.window.close()

  // Sin conexión al ingresar.
  const ingreso = abrirPaginaConServidor(servidorConLosPasos({ ingresarALaApp: sinConexion }))
  ingresar(ingreso, '00000000', '15/03/1990')
  avisos.push(tieneIcono(ingreso, 'mensaje'))
  ingreso.window.close()

  assert.deepEqual(avisos, [true, true, true, true, true])
})

test('mientras sube un archivo, el aviso no lleva el icono', () => {
  const servidor = servidorEnMemoria({
    ingresarALaApp: () => BIENVENIDA,
    confirmarDatos: () => CONFIRMACION_CON_DJ,
    aceptarDeclaracion: () => DECLARACION_ACEPTADA,
    // No responde: la página sigue esperando.
    subirDocumento: () => new Promise(() => {}),
  })
  const dom = abrirPaginaConServidor(servidor)
  llegarALosDocumentos(dom)
  // Antes: un aviso de que falta elegir el archivo.
  dom.window.document.querySelector<HTMLFormElement>('#formulario-de-firma')!.requestSubmit()

  elegirArchivo(dom, 'archivo-de-firma', PNG_FICTICIO, 'firma.png', 'image/png')
  dom.window.document.querySelector<HTMLFormElement>('#formulario-de-firma')!.requestSubmit()

  assert.equal(textoDe(dom, 'mensaje-de-firma'), 'Subiendo tu archivo…')
  assert.equal(tieneIcono(dom, 'mensaje-de-firma'), false)
  dom.window.close()
})

test('un ingreso no reconocido lleva el icono; uno correcto, no', () => {
  let intentos = 0
  const dom = abrirPaginaConServidor(
    servidorConLosPasos({
      ingresarALaApp: () => {
        intentos += 1
        return intentos === 1
          ? { reconocido: false, mensaje: 'Revisa tu número de documento y tu fecha de nacimiento.' }
          : BIENVENIDA
      },
    }),
  )

  ingresar(dom, '00000000', '01/01/1990')
  const noReconocido = tieneIcono(dom, 'mensaje')
  ingresar(dom, '00000000', '15/03/1990')

  assert.equal(noReconocido, true)
  assert.equal(textoDe(dom, 'mensaje'), BIENVENIDA.mensaje)
  assert.equal(tieneIcono(dom, 'mensaje'), false)
  dom.window.close()
})

test('al volver a entrar con la captura del pago no válida, el aviso lleva el icono', () => {
  const dom = abrirPaginaConServidor(
    servidorConLosPasos({
      ingresarALaApp: () => ({
        ...BIENVENIDA,
        preinscrito: true,
        puedeSubirComprobanteDePago: true,
        capturaNoValida: true,
        mensaje:
          'Bienvenido(a), Egresada de Prueba. Pagos no pudo validar la captura de tu pago por este ' +
          'motivo: La captura no muestra el monto. Sube otra captura aquí.',
      }),
    }),
  )

  ingresar(dom, '00000000', '15/03/1990')

  assert.equal(tieneIcono(dom, 'mensaje'), true)
  dom.window.close()
})

test('la confirmación de cada paso no lleva el icono', async () => {
  // Cada función del servidor dice con su propia clave que el paso avanzó.
  const AVANZA = 'Confirmación ficticia.'
  const casos: { mensaje: string; abrir: () => Promise<JSDOM> }[] = [
    {
      mensaje: 'mensaje-de-datos',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ confirmarDatos: () => ({ ...CONFIRMACION_CON_DJ, mensaje: AVANZA }) }),
        )
        ingresar(dom, '00000000', '15/03/1990')
        confirmar(dom)
        return dom
      },
    },
    {
      // Ya preinscrito, actualiza su correo o su celular.
      mensaje: 'mensaje-de-datos',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({
            ingresarALaApp: () => ({ ...BIENVENIDA, preinscrito: true }),
            confirmarDatos: () => ({ confirmado: true, preinscrito: true, mensaje: AVANZA }),
          }),
        )
        ingresar(dom, '00000000', '15/03/1990')
        dom.window.document.querySelector<HTMLButtonElement>('#cambiar-contacto')!.click()
        confirmar(dom, { celular: '900000000' })
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-declaracion',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ aceptarDeclaracion: () => ({ aceptado: true, mensaje: AVANZA }) }),
        )
        llegarALosDocumentos(dom)
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-identidad',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ subirDocumento: () => ({ subido: true, mensaje: AVANZA }) }),
        )
        llegarALosDocumentos(dom)
        await subirImagen(dom, 'archivo-de-identidad', 'formulario-de-identidad', 'mensaje-de-identidad')
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-descarga',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({
            descargarDeclaracion: () => ({ descargado: true, mensaje: AVANZA, contenido: 'JVBERi0=' }),
          }),
        )
        // jsdom no descarga archivos: se evita la descarga y se sigue.
        dom.window.URL.createObjectURL = () => 'blob:declaracion-ficticia'
        dom.window.URL.revokeObjectURL = () => {}
        dom.window.document.addEventListener('click', (evento) => evento.preventDefault())
        llegarALosDocumentos(dom)
        dom.window.document.querySelector<HTMLFormElement>('#formulario-de-descarga')!.requestSubmit()
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-preinscripcion',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ confirmarPreinscripcion: () => ({ confirmado: true, mensaje: AVANZA }) }),
        )
        llegarALosDocumentos(dom)
        pedirElRecibo(dom)
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-recibo',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({ confirmarPreinscripcion: () => ({ confirmado: true, mensaje: AVANZA }) }),
        )
        llegarALosDocumentos(dom)
        pedirElRecibo(dom)
        return dom
      },
    },
    {
      mensaje: 'mensaje-de-comprobante-de-pago',
      abrir: async () => {
        const dom = abrirPaginaConServidor(
          servidorConLosPasos({
            ingresarALaApp: () => ({ ...BIENVENIDA, preinscrito: true, puedeSubirComprobanteDePago: true }),
            subirComprobanteDePago: () => ({ subido: true, mensaje: AVANZA }),
          }),
        )
        ingresar(dom, '00000000', '15/03/1990')
        await subirImagen(
          dom,
          'archivo-de-comprobante-de-pago',
          'formulario-de-comprobante-de-pago',
          'mensaje-de-comprobante-de-pago',
        )
        return dom
      },
    },
  ]

  for (const { mensaje, abrir } of casos) {
    const dom = await abrir()
    assert.equal(textoDe(dom, mensaje), AVANZA, mensaje)
    assert.equal(tieneIcono(dom, mensaje), false, mensaje)
    dom.window.close()
  }
})

test('al subir otra captura del pago, el aviso de la captura no válida se quita', async () => {
  const dom = abrirPaginaConServidor(
    servidorConLosPasos({
      ingresarALaApp: () => ({
        ...BIENVENIDA,
        preinscrito: true,
        puedeSubirComprobanteDePago: true,
        capturaNoValida: true,
        mensaje: 'Bienvenido(a), Egresada de Prueba. Pagos no pudo validar la captura de tu pago.',
      }),
      subirComprobanteDePago: () => ({ subido: true, mensaje: 'Recibimos la captura de tu pago.' }),
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')

  await subirImagen(
    dom,
    'archivo-de-comprobante-de-pago',
    'formulario-de-comprobante-de-pago',
    'mensaje-de-comprobante-de-pago',
  )

  assert.equal(textoDe(dom, 'mensaje'), '')
  assert.equal(textoDe(dom, 'mensaje-de-comprobante-de-pago'), 'Recibimos la captura de tu pago.')
  dom.window.close()
})
