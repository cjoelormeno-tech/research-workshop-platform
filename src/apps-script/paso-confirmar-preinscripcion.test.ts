import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CARA_DEL_DNI, pdfFicticio } from '../test/archivos-ficticios.ts'
import {
  comoLoRecibeElNavegador,
  googleEnMemoria,
  TITULOS_DE_PREINSCRIPCIONES,
} from '../test/dobles-de-google.ts'
import { AHORA_DE_PRUEBA, cargarPaquete } from '../test/paquete.ts'

type Contexto = Awaited<ReturnType<typeof cargarPaquete>>

const DATOS_CORRECTOS = { documento: '00000000', fechaNacimiento: '15/03/1990' }
// Lo que manda la página cuando el egresado confirma sin tocar nada.
const SIN_CAMBIOS = {
  nombres: 'Egresada de Prueba',
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  correoPersonal: '',
  celular: '',
}
// Archivos ficticios. El documento de identidad es un PDF de verdad, de una página: al
// confirmar se guarda unido con la DJ (H7b).
const PDF_FICTICIO = [...(await pdfFicticio(CARA_DEL_DNI))]
const PNG_FICTICIO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('firma ficticia')]
const enBase64 = (bytes: number[]) => Buffer.from(bytes).toString('base64')

// Como en la página: entra, confirma sus datos y acepta la DJ. Devuelve el código de sesión.
function aceptarLaDeclaracion(contexto: Contexto): string {
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS })
  contexto.aceptarDeclaracion({ sesion, acepto: true })
  return sesion
}

function subirElDocumentoDeIdentidad(contexto: Contexto, sesion: string): void {
  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) })
}

function subirLaFirma(contexto: Contexto, sesion: string): void {
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
}

test('confirmarPreinscripcion no confirma si falta un paso y dice cuál falta', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const pedirElRecibo = (sesion: string) =>
    comoLoRecibeElNavegador(contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' }))
  const { sesion: sinDeclaracion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  const sesion = aceptarLaDeclaracion(contexto)

  const respuestas = [pedirElRecibo(sinDeclaracion), pedirElRecibo(sesion)]
  subirElDocumentoDeIdentidad(contexto, sesion)
  respuestas.push(pedirElRecibo(sesion))

  assert.deepEqual(respuestas, [
    {
      confirmado: false,
      sesionVencida: true,
      mensaje: 'Primero acepta la declaración jurada para pedir tu recibo.',
    },
    {
      confirmado: false,
      mensaje: 'Antes de pedir tu recibo, sube tu documento de identidad y tu firma.',
    },
    { confirmado: false, mensaje: 'Antes de pedir tu recibo, sube tu firma.' },
  ])
  assert.deepEqual(google.filasDePreinscripciones, [TITULOS_DE_PREINSCRIPCIONES])
})

// Como en la página: entra, confirma sus datos, acepta la DJ y sube sus dos archivos.
function completarLosPasos(contexto: Contexto): string {
  const sesion = aceptarLaDeclaracion(contexto)
  subirElDocumentoDeIdentidad(contexto, sesion)
  subirLaFirma(contexto, sesion)
  return sesion
}

test('confirmarPreinscripcion con boleta confirma la preinscripción y la anota en "Preinscripciones"', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  const respuesta = contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    confirmado: true,
    mensaje:
      'Confirmamos tu preinscripción. En un plazo máximo de 1 día hábil te enviaremos a tu correo tu recibo de pago.',
  })
  // AHORA_DE_PRUEBA es el lunes 21/12/2026 a las 10:00 de Lima.
  assert.deepEqual(google.filasDePreinscripciones, [
    TITULOS_DE_PREINSCRIPCIONES,
    ['00000000', AHORA_DE_PRUEBA, 'Boleta', '', '', ''],
  ])
})
