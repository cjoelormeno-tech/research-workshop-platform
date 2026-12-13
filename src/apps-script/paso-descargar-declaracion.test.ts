import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  comoLoRecibeElNavegador,
  googleEnMemoria,
  TITULOS_DE_DOCUMENTOS_SUBIDOS,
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
// Archivos ficticios, con los primeros bytes de cada formato.
const PDF_FICTICIO = [...Buffer.from('%PDF-1.7\ndocumento de identidad ficticio')]
const PNG_FICTICIO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('firma ficticia')]
const enBase64 = (bytes: number[]) => Buffer.from(bytes).toString('base64')

// Como en la página: entra, confirma sus datos y acepta la DJ. Devuelve el código de sesión.
function aceptarLaDeclaracion(contexto: Contexto): string {
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS })
  contexto.aceptarDeclaracion({ sesion, acepto: true })
  return sesion
}

// Además sube el documento de identidad y la firma, como pide la pregunta 31.
function subirLosDocumentos(contexto: Contexto): string {
  const sesion = aceptarLaDeclaracion(contexto)
  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
  return sesion
}

test('descargarDeclaracion guarda el PDF en la carpeta privada y lo anota en "Documentos subidos"', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = subirLosDocumentos(contexto)

  contexto.descargarDeclaracion({ sesion })

  // El nombre lleva el cuarto código del doble de Utilities.getUuid (sesión, documento
  // de identidad, firma y DJ).
  const declaracion = google.archivosEnDrive[2]
  assert.equal(declaracion?.carpeta, 'id-de-prueba-de-la-carpeta-de-documentos')
  assert.equal(declaracion?.nombre, 'declaracion-jurada-sesion-ficticia-4.pdf')
  assert.equal(declaracion?.tipo, 'application/pdf')
  // AHORA_DE_PRUEBA es el lunes 21/12/2026 a las 10:00 de Lima.
  assert.deepEqual(google.filasDeDocumentosSubidos, [
    TITULOS_DE_DOCUMENTOS_SUBIDOS,
    ['00000000', 'Documento de identidad', 'archivo-ficticio-1', AHORA_DE_PRUEBA],
    ['00000000', 'Firma', 'archivo-ficticio-2', AHORA_DE_PRUEBA],
    ['00000000', 'Declaración jurada', 'archivo-ficticio-3', AHORA_DE_PRUEBA],
  ])
})

test('descargarDeclaracion entrega el PDF a la página para descargarlo', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = subirLosDocumentos(contexto)

  const resultado = contexto.descargarDeclaracion({ sesion })

  // El mismo PDF que quedó en la carpeta, en base64: la página no necesita acceso a Drive.
  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    descargado: true,
    mensaje: 'Tu declaración jurada está lista.',
    contenido: enBase64(google.archivosEnDrive[2]?.bytes ?? []),
  })
})
