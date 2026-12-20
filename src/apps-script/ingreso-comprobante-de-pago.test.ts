// H10: en la página del egresado, quien ya tiene recibo sube la captura de su pago.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { JSDOM } from 'jsdom'

import { elegirArchivo, enBase64, esperarHasta } from '../test/archivos-en-la-pagina.ts'
import {
  abrirPaginaConServidor,
  BIENVENIDA,
  ingresar,
  servidorEnMemoria,
  textoDe,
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

const CAPTURA_DEL_PAGO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('pago ficticio')]
const COMPROBANTE_SUBIDO = {
  subido: true,
  mensaje:
    'Recibimos la captura de tu pago. Pagos la valida en un plazo máximo de 1 día hábil y te ' +
    'avisamos por correo.',
}

function subirComprobante(dom: JSDOM): void {
  dom.window.document
    .querySelector<HTMLFormElement>('#formulario-de-comprobante-de-pago')!
    .requestSubmit()
}

test('la página sube la captura del pago y muestra el mensaje; sin archivo o con más de 10 MB lo dice sin llamar al servidor', async () => {
  const recibidos: unknown[] = []
  const dom = abrirPaginaConServidor(
    servidorQueResponde(() => BIENVENIDA_CON_RECIBO, {
      subirComprobanteDePago: (datos) => {
        recibidos.push(datos)
        return COMPROBANTE_SUBIDO
      },
    }),
  )
  ingresar(dom, '00000000', '15/03/1990')
  const pesada = [...CAPTURA_DEL_PAGO, ...new Array<number>(10 * 1024 * 1024).fill(0)]

  subirComprobante(dom)
  const sinArchivo = textoDe(dom, 'mensaje-de-comprobante-de-pago')
  elegirArchivo(dom, 'archivo-de-comprobante-de-pago', pesada, 'pago.png', 'image/png')
  subirComprobante(dom)
  const conMasDe10Mb = textoDe(dom, 'mensaje-de-comprobante-de-pago')
  const llamadasAntes = recibidos.length
  elegirArchivo(dom, 'archivo-de-comprobante-de-pago', CAPTURA_DEL_PAGO, 'Pago de Egresada.png', 'image/png')
  subirComprobante(dom)
  await esperarHasta(() => recibidos.length === 1)

  assert.deepEqual(
    { sinArchivo, conMasDe10Mb, llamadasAntes },
    {
      sinArchivo: 'Elige un archivo antes de subirlo.',
      conMasDe10Mb:
        'El archivo pesa más de 10 MB. Elige uno más liviano, por ejemplo una foto con menos resolución.',
      llamadasAntes: 0,
    },
  )
  // El nombre del archivo puede traer el nombre del egresado: no se envía.
  assert.deepEqual(JSON.parse(JSON.stringify(recibidos)), [
    { sesion: 'sesion-ficticia-1', contenido: enBase64(CAPTURA_DEL_PAGO) },
  ])
  assert.equal(textoDe(dom, 'mensaje-de-comprobante-de-pago'), COMPROBANTE_SUBIDO.mensaje)
  dom.window.close()
})

test('ya subido el comprobante, la página oculta el formulario y deja el mensaje; si no se subió, el formulario sigue', async () => {
  // Mientras está en revisión no se sube otro (pregunta 44).
  let respuesta: unknown = {
    subido: false,
    mensaje: 'La captura de tu pago debe ser una imagen PNG o JPG. Elige otro archivo.',
  }
  const dom = abrirPaginaConServidor(
    servidorQueResponde(() => BIENVENIDA_CON_RECIBO, { subirComprobanteDePago: () => respuesta }),
  )
  const formulario = () =>
    dom.window.document.querySelector<HTMLFormElement>('#formulario-de-comprobante-de-pago')
  ingresar(dom, '00000000', '15/03/1990')

  elegirArchivo(dom, 'archivo-de-comprobante-de-pago', CAPTURA_DEL_PAGO, 'pago.png', 'image/png')
  subirComprobante(dom)
  await esperarHasta(() => textoDe(dom, 'mensaje-de-comprobante-de-pago') === (respuesta as { mensaje: string }).mensaje)
  const trasElRechazo = formulario()?.hidden
  respuesta = COMPROBANTE_SUBIDO
  elegirArchivo(dom, 'archivo-de-comprobante-de-pago', CAPTURA_DEL_PAGO, 'pago.png', 'image/png')
  subirComprobante(dom)
  await esperarHasta(() => textoDe(dom, 'mensaje-de-comprobante-de-pago') === COMPROBANTE_SUBIDO.mensaje)

  assert.equal(trasElRechazo, false)
  assert.equal(formulario()?.hidden, true)
  assert.equal(dom.window.document.querySelector<HTMLElement>('#subir-comprobante-de-pago')?.hidden, false)
  dom.window.close()
})

test('al entrar, la sección del comprobante no trae el archivo, el mensaje ni el formulario oculto de quien usó la página antes', async () => {
  // En una computadora compartida, quien llegue después no ve lo del egresado anterior.
  let respuesta: { subido: boolean; mensaje: string } = { subido: false, mensaje: 'Rechazo ficticio.' }
  const dom = abrirPaginaConServidor(
    servidorQueResponde(() => BIENVENIDA_CON_RECIBO, { subirComprobanteDePago: () => respuesta }),
  )
  const { document } = dom.window
  const selector = () => document.querySelector<HTMLInputElement>('#archivo-de-comprobante-de-pago')
  const formulario = () => document.querySelector<HTMLFormElement>('#formulario-de-comprobante-de-pago')
  const loQueQueda = () => ({
    archivo: selector()?.value,
    mensaje: textoDe(dom, 'mensaje-de-comprobante-de-pago'),
    formularioOculto: formulario()?.hidden,
  })
  const subirYTerminar = async () => {
    ingresar(dom, '00000000', '15/03/1990')
    elegirArchivo(dom, 'archivo-de-comprobante-de-pago', CAPTURA_DEL_PAGO, 'pago.png', 'image/png')
    subirComprobante(dom)
    await esperarHasta(() => textoDe(dom, 'mensaje-de-comprobante-de-pago') === respuesta.mensaje)
    terminar(dom)
  }

  // La captura rechazada queda elegida, con su mensaje.
  await subirYTerminar()
  ingresar(dom, '00000001', '15/03/1990')
  const trasUnRechazo = loQueQueda()
  terminar(dom)
  // La subida aceptada oculta el formulario.
  respuesta = COMPROBANTE_SUBIDO
  await subirYTerminar()
  ingresar(dom, '00000001', '15/03/1990')

  const vacia = { archivo: '', mensaje: '', formularioOculto: false }
  assert.deepEqual([trasUnRechazo, loQueQueda()], [vacia, vacia])
  dom.window.close()
})
