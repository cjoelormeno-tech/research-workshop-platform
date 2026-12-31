import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'

import {
  comoLoRecibeElNavegador,
  CONTACTO_EN_LA_HOJA,
  contentServiceEnMemoria,
  FILAS_DE_PRUEBA_BD_CALENDARIO,
  FILAS_DE_PRUEBA_BD_EGRESADOS,
  googleEnMemoria,
  htmlServiceEnMemoria,
  MSC,
  SECRETO_DE_PRUEBA,
  TITULOS_DE_DATOS_ACTUALIZADOS,
  TITULOS_DE_DECLARACIONES_JURADAS,
  TITULOS_DE_DOCUMENTOS_SUBIDOS,
} from '../test/dobles-de-google.ts'
import { AHORA_DE_PRUEBA, cargarPaquete } from '../test/paquete.ts'

const AHORA = AHORA_DE_PRUEBA.getTime()
const DATOS_CORRECTOS = { documento: '00000000', fechaNacimiento: '15/03/1990' }
const FECHA_EQUIVOCADA = { documento: '00000000', fechaNacimiento: '16/03/1990' }
const BIENVENIDA = {
  reconocido: true,
  puedeInscribirse: true,
  mensaje: 'Bienvenido(a), Egresada de Prueba',
  datos: {
    nombres: 'Egresada de Prueba',
    apellidoPaterno: 'Ficticia',
    apellidoMaterno: 'Inventada',
    correoPersonal: 'e*****@example.com',
    celular: '******000',
  },
  // El primer código que da el doble de Utilities.getUuid.
  sesion: 'sesion-ficticia-1',
}
const INSCRIPCIONES_CERRADAS = {
  reconocido: false,
  mensaje:
    'Las inscripciones están cerradas. El periodo de inscripción va del lunes 21 de diciembre ' +
    'de 2026 al miércoles 3 de febrero de 2027, hora de Lima.',
}
const SIN_CONVOCATORIA = {
  reconocido: false,
  mensaje: 'Las inscripciones están cerradas. Pronto anunciaremos las nuevas fechas.',
}
const ERROR_INESPERADO = {
  reconocido: false,
  mensaje:
    'Tuvimos un problema al revisar tus datos. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.',
}

test('doGet muestra la página de ingreso', async () => {
  const { pagina, HtmlService } = htmlServiceEnMemoria()
  const contexto = await cargarPaquete({ HtmlService })

  contexto.doGet()

  assert.deepEqual(pagina, {
    archivo: 'ingreso',
    titulo: 'Inscripción | Taller Trabajo de Investigación',
    metaEtiquetas: { viewport: 'width=device-width, initial-scale=1' },
    // La muestra /inscripcion, en el sitio de la landing (H20).
    dentroDeOtrosSitios: 'ALLOWALL',
  })
})

test('doGet con ?vista=pagos muestra la página del panel de pagos', async () => {
  // La página no lleva datos: los pide a abrirPanelDePagos, que revisa la cuenta (H9).
  const { pagina, HtmlService } = htmlServiceEnMemoria()
  const contexto = await cargarPaquete({ HtmlService })

  contexto.doGet({ parameter: { vista: 'pagos' } })

  assert.deepEqual(pagina, {
    archivo: 'pagos',
    titulo: 'Panel de pagos | Taller Trabajo de Investigación',
    metaEtiquetas: { viewport: 'width=device-width, initial-scale=1' },
    // El panel reconoce al asistente por su cuenta de Google: si otro sitio lo mostrara, podría
    // engañarlo para que pulse un botón sin saberlo (clickjacking).
    dentroDeOtrosSitios: 'DEFAULT',
  })
})

test('doGet entrega a la landing, en JSON, las fechas de la convocatoria vigente de BD_Calendario', async () => {
  const { respuestas, ContentService } = contentServiceEnMemoria()
  const contexto = await cargarPaquete({ ...googleEnMemoria().globales, ContentService })

  contexto.doGet({ parameter: { datos: 'calendario' } })

  // El 21/12/2026 (la hora de las pruebas) la convocatoria vigente es la del piloto.
  assert.equal(respuestas.length, 1)
  assert.equal(respuestas[0]?.tipo, 'JSON')
  assert.deepEqual(JSON.parse(respuestas[0]?.texto ?? ''), {
    inicioDeInscripciones: 'lunes 21 de diciembre de 2026',
    cierreDeInscripciones: 'miércoles 3 de febrero de 2027',
    anulacionDeRecibos: 'jueves 4 de febrero de 2027',
    inicioDelTaller: 'lunes 8 de febrero de 2027',
  })
})

test('doGet escribe las fechas en la zona horaria de BD_Calendario', async () => {
  // Una hoja en Tokio: Sheets entrega cada fecha a la medianoche de Tokio, que en Lima
  // todavía es el día anterior.
  const enTokio = (dia: string) => new Date(`${dia}T00:00:00+09:00`)
  const calendarioEnTokio = [
    [
      'Inicio de inscripciones y pagos',
      'Cierre de inscripciones y pagos',
      'Anulación de recibos',
      'Inicio del taller',
    ],
    [enTokio('2026-12-21'), enTokio('2027-02-03'), enTokio('2027-02-04'), enTokio('2027-02-08')],
  ]
  const google = googleEnMemoria(undefined, undefined, calendarioEnTokio, 'Asia/Tokyo')
  const { respuestas, ContentService } = contentServiceEnMemoria()
  const contexto = await cargarPaquete({ ...google.globales, ContentService })

  contexto.doGet({ parameter: { datos: 'calendario' } })

  assert.deepEqual(JSON.parse(respuestas[0]?.texto ?? ''), {
    inicioDeInscripciones: 'lunes 21 de diciembre de 2026',
    cierreDeInscripciones: 'miércoles 3 de febrero de 2027',
    anulacionDeRecibos: 'jueves 4 de febrero de 2027',
    inicioDelTaller: 'lunes 8 de febrero de 2027',
  })
})

test('doGet lleva al registro el aviso de filas de BD_Calendario con fechas a medias', async () => {
  const conUnaFilaAMedias = [...FILAS_DE_PRUEBA_BD_CALENDARIO, ['De junio', '01/06/2027', '', '', '']]
  const google = googleEnMemoria(undefined, undefined, conUnaFilaAMedias)
  const { ContentService } = contentServiceEnMemoria()
  const contexto = await cargarPaquete({ ...google.globales, ContentService })

  contexto.doGet({ parameter: { datos: 'calendario' } })

  assert.deepEqual(google.avisos, [
    'Filas de BD_Calendario con fechas incompletas, escritas como texto o con el cierre antes ' +
      'del inicio: 1. No cuentan para la app, la landing ni los correos; revisa sus cuatro fechas.',
  ])
})

test('sin convocatoria vigente en BD_Calendario, doGet responde que no hay convocatoria', async () => {
  const { respuestas, ContentService } = contentServiceEnMemoria()
  const contexto = await cargarPaquete(
    { ...googleEnMemoria().globales, ContentService },
    new Date('2027-06-01T15:00:00Z'),
  )

  contexto.doGet({ parameter: { datos: 'calendario' } })

  // Después del cierre de abril no queda ninguna: la landing dice "Pronto anunciaremos las
  // nuevas fechas" (Joel, 19/12, P42). Distinto de no poder leer BD_Calendario (abajo).
  assert.equal(respuestas[0]?.tipo, 'JSON')
  assert.deepEqual(JSON.parse(respuestas[0]?.texto ?? ''), { sinConvocatoria: true })
})

test('si BD_Calendario no se puede leer, doGet responde sin fechas y registra el error', async () => {
  const sinAnulacion = [['Inicio de inscripciones y pagos', 'Cierre de inscripciones y pagos', 'Inicio del taller']]
  const google = googleEnMemoria(undefined, undefined, sinAnulacion)
  const { respuestas, ContentService } = contentServiceEnMemoria()
  const contexto = await cargarPaquete({ ...google.globales, ContentService })

  contexto.doGet({ parameter: { datos: 'calendario' } })

  assert.equal(respuestas[0]?.tipo, 'JSON')
  assert.deepEqual(JSON.parse(respuestas[0]?.texto ?? ''), {})
  assert.equal(google.errores.length, 1)
  assert.match(google.errores[0] ?? '', /A BD_Calendario le falta la columna "Anulación de recibos"/)
})

test('ingresarALaApp reconoce a un egresado de BD_Egresados', async () => {
  const contexto = await cargarPaquete(googleEnMemoria().globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), BIENVENIDA)
})

test('tras un ingreso correcto, ingresarALaApp entrega un código de sesión y los datos para confirmar, sin el documento ni la fecha', async () => {
  const contexto = await cargarPaquete(googleEnMemoria().globales)

  const resultado = comoLoRecibeElNavegador(contexto.ingresarALaApp(DATOS_CORRECTOS))

  assert.deepEqual(resultado, BIENVENIDA)
  const loQueRecibeElNavegador = JSON.stringify(resultado)
  assert.equal(loQueRecibeElNavegador.includes('00000000'), false, 'sin el documento')
  assert.equal(loQueRecibeElNavegador.includes('15/03/1990'), false, 'sin la fecha de nacimiento')
  assert.equal(loQueRecibeElNavegador.includes('egresada@'), false, 'sin el correo completo')
})

test('guarda el código de sesión en la caché del script por 1 hora, con el documento', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp({ documento: '00.000.000', fechaNacimiento: '15/03/1990' })

  assert.deepEqual(
    [...google.cache.valores],
    [['sesion_sesion-ficticia-1', { valor: '00000000', segundos: 3600 }]],
  )
})

// Lo que manda la página cuando el egresado confirma sin tocar nada.
const SIN_CAMBIOS = {
  nombres: 'Egresada de Prueba',
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  correoPersonal: '',
  celular: '',
}
// Los datos de la DJ (H5) de la egresada de prueba, sin cambios.
const DECLARACION = {
  nombreCompleto: 'Egresada de Prueba Ficticia Inventada',
  documento: '*****000',
  maestria: 'Maestría en Solución de Conflictos',
  correo: 'e*****@example.com',
  celular: '******000',
}
const DATOS_CONFIRMADOS = {
  confirmado: true,
  mensaje: 'Gracias. Tus datos están confirmados.',
  declaracion: DECLARACION,
}

test('confirmarDatos sin cambios no escribe en las hojas', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)

  const resultado = contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), DATOS_CONFIRMADOS)
  assert.deepEqual(google.filasDeDatosActualizados, [TITULOS_DE_DATOS_ACTUALIZADOS])
})

test('confirmarDatos guarda en "Datos actualizados" solo los datos que cambiaron, con el documento y la fecha', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)

  const resultado = contexto.confirmarDatos({
    sesion,
    ...SIN_CAMBIOS,
    apellidoMaterno: 'Corregida',
    correoPersonal: 'nuevo@example.com',
  })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    ...DATOS_CONFIRMADOS,
    declaracion: {
      ...DECLARACION,
      nombreCompleto: 'Egresada de Prueba Ficticia Corregida',
      correo: 'n*****@example.com',
    },
  })
  assert.deepEqual(google.filasDeDatosActualizados, [
    TITULOS_DE_DATOS_ACTUALIZADOS,
    ['00000000', AHORA_DE_PRUEBA, '', '', 'Corregida', 'nuevo@example.com', ''],
  ])
})

test('confirmarDatos entrega los datos de la DJ, con los nombres ya corregidos', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)

  const resultado = contexto.confirmarDatos({
    sesion,
    ...SIN_CAMBIOS,
    apellidoMaterno: 'Corregida',
    celular: '900000456',
  })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    ...DATOS_CONFIRMADOS,
    declaracion: {
      ...DECLARACION,
      nombreCompleto: 'Egresada de Prueba Ficticia Corregida',
      celular: '******456',
    },
  })
})

const DECLARACION_ACEPTADA = {
  aceptado: true,
  mensaje: 'Gracias. Registramos que aceptaste la declaración jurada.',
}
const SIN_ACEPTAR = {
  aceptado: false,
  mensaje: 'Para continuar, lee la declaración jurada y marca "Acepto".',
}

// Como en la página: entra, confirma sus datos y así ve la DJ. Devuelve el código de sesión.
function verLaDeclaracion(contexto: Awaited<ReturnType<typeof cargarPaquete>>): string {
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS })
  return sesion
}

test('aceptarDeclaracion guarda en "Declaraciones juradas" solo el documento y la fecha y la hora de la aceptación', async () => {
  // Joel (13/12): la "Dirección" del Anexo 3 es el correo, que ya está en los datos confirmados.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = verLaDeclaracion(contexto)

  const resultado = contexto.aceptarDeclaracion({ sesion, acepto: true })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), DECLARACION_ACEPTADA)
  // AHORA_DE_PRUEBA es el lunes 21/12/2026 a las 10:00 de Lima.
  assert.deepEqual(google.filasDeDeclaraciones, [
    TITULOS_DE_DECLARACIONES_JURADAS,
    ['00000000', AHORA_DE_PRUEBA],
  ])
})

test('aceptarDeclaracion no escribe si en esa sesión no se confirmaron los datos, porque la DJ no se mostró', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  // Sin pasar por confirmarDatos, como quien llama a la función desde la consola del navegador.
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)

  const resultado = contexto.aceptarDeclaracion({ sesion, acepto: true })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    aceptado: false,
    mensaje: 'Primero confirma tus datos para ver la declaración jurada.',
  })
  assert.deepEqual(google.filasDeDeclaraciones, [TITULOS_DE_DECLARACIONES_JURADAS])
})

test('aceptar dos veces la DJ en la misma sesión guarda una sola fila', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = verLaDeclaracion(contexto)
  contexto.aceptarDeclaracion({ sesion, acepto: true })

  const resultado = contexto.aceptarDeclaracion({ sesion, acepto: true })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), DECLARACION_ACEPTADA)
  assert.deepEqual(google.filasDeDeclaraciones, [
    TITULOS_DE_DECLARACIONES_JURADAS,
    ['00000000', AHORA_DE_PRUEBA],
  ])
})

test('aceptarDeclaracion no escribe si BD_Inscripciones no está en hora de Lima, y lo registra', async () => {
  // Sheets guarda la fecha en la zona del archivo: fuera de Lima, la hora de aceptación saldría corrida.
  const google = googleEnMemoria(undefined, undefined, undefined, undefined, 'America/Indianapolis')
  const contexto = await cargarPaquete(google.globales)
  const sesion = verLaDeclaracion(contexto)

  const resultado = contexto.aceptarDeclaracion({ sesion, acepto: true })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    aceptado: false,
    mensaje:
      'Tuvimos un problema al registrar tu aceptación. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.',
  })
  assert.deepEqual(google.filasDeDeclaraciones, [TITULOS_DE_DECLARACIONES_JURADAS])
  assert.deepEqual(google.errores, [
    'No se pudo registrar la aceptación de la declaración jurada. Error: BD_Inscripciones está ' +
      'en la zona horaria America/Indianapolis y debe estar en America/Lima. Cámbiala en ' +
      'Archivo > Configuración.',
  ])
})

test('aceptarDeclaracion sin "Acepto" responde el mensaje amable y no escribe', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = verLaDeclaracion(contexto)

  const resultado = contexto.aceptarDeclaracion({ sesion, acepto: false })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), SIN_ACEPTAR)
  assert.deepEqual(google.filasDeDeclaraciones, [TITULOS_DE_DECLARACIONES_JURADAS])
})

test('aceptarDeclaracion con un código vencido o inventado pide volver a ingresar y no escribe', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.aceptarDeclaracion({ sesion: 'codigo-inventado', acepto: true })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    aceptado: false,
    sesionVencida: true,
    mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
  })
  assert.deepEqual(google.filasDeDeclaraciones, [TITULOS_DE_DECLARACIONES_JURADAS])
})

test('aceptarDeclaracion rechaza datos que no son del tipo esperado o son demasiado largos', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = verLaDeclaracion(contexto)
  const ilegibles = [
    null,
    'texto suelto',
    { sesion: 123, acepto: true },
    { sesion: 'A'.repeat(101), acepto: true },
    { sesion, acepto: 'si' },
    { sesion },
  ]

  for (const datos of ilegibles) {
    assert.deepEqual(
      comoLoRecibeElNavegador(contexto.aceptarDeclaracion(datos)),
      SIN_ACEPTAR,
      JSON.stringify(datos),
    )
  }
  assert.deepEqual(google.filasDeDeclaraciones, [TITULOS_DE_DECLARACIONES_JURADAS])
})

test('ante un error inesperado, aceptarDeclaracion registra el contexto sin datos personales y muestra un mensaje genérico', async () => {
  const google = googleEnMemoria()
  google.filasDeDeclaraciones[0] = ['ID', 'Fecha']
  const contexto = await cargarPaquete(google.globales)
  const sesion = verLaDeclaracion(contexto)

  const resultado = contexto.aceptarDeclaracion({ sesion, acepto: true })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    aceptado: false,
    mensaje:
      'Tuvimos un problema al registrar tu aceptación. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.',
  })
  assert.deepEqual(google.errores, [
    'No se pudo registrar la aceptación de la declaración jurada. Error: A la pestaña ' +
      'Declaraciones juradas le falta la columna "Fecha de aceptación". Revisa la fila de títulos.',
  ])
})

// H6: archivos ficticios, con los primeros bytes de cada formato.
const PDF_FICTICIO = [...Buffer.from('%PDF-1.7\ndocumento de identidad ficticio')]
const PNG_FICTICIO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('firma ficticia')]
const enBase64 = (bytes: number[]) => Buffer.from(bytes).toString('base64')

// Como en la página: entra, confirma sus datos y acepta la DJ. Devuelve el código de sesión.
function aceptarLaDeclaracion(contexto: Awaited<ReturnType<typeof cargarPaquete>>): string {
  const sesion = verLaDeclaracion(contexto)
  contexto.aceptarDeclaracion({ sesion, acepto: true })
  return sesion
}

test('subirDocumento guarda el archivo en la carpeta privada con un nombre sin datos personales', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  const resultado = contexto.subirDocumento({
    sesion,
    cual: 'documentoDeIdentidad',
    contenido: enBase64(PDF_FICTICIO),
  })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    subido: true,
    mensaje: 'Recibimos tu documento de identidad.',
  })
  // El nombre lleva el segundo código del doble de Utilities.getUuid (el primero fue la sesión).
  assert.deepEqual(google.archivosEnDrive, [
    {
      id: 'archivo-ficticio-1',
      carpeta: 'id-de-prueba-de-la-carpeta-de-documentos',
      nombre: 'documento-de-identidad-sesion-ficticia-2.pdf',
      tipo: 'application/pdf',
      bytes: PDF_FICTICIO,
    },
  ])
})

test('subirDocumento registra en "Documentos subidos" el documento, cuál es, el archivo y la fecha y la hora', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  // AHORA_DE_PRUEBA es el lunes 21/12/2026 a las 10:00 de Lima.
  assert.deepEqual(google.filasDeDocumentosSubidos, [
    TITULOS_DE_DOCUMENTOS_SUBIDOS,
    ['00000000', 'Documento de identidad', 'archivo-ficticio-1', AHORA_DE_PRUEBA],
    ['00000000', 'Firma', 'archivo-ficticio-2', AHORA_DE_PRUEBA],
  ])
})

test('subirDocumento con un archivo inválido responde el mensaje amable y no guarda nada', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  // Un PDF como firma: la firma tiene que ser una imagen.
  const resultado = contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PDF_FICTICIO) })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    subido: false,
    mensaje: 'Tu firma debe ser una imagen PNG o JPG. Elige otro archivo.',
  })
  assert.deepEqual(google.archivosEnDrive, [])
  assert.deepEqual(google.filasDeDocumentosSubidos, [TITULOS_DE_DOCUMENTOS_SUBIDOS])
})

test('subir otro archivo del mismo tipo manda el anterior a la papelera y deja el nuevo', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  const resultado = contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), { subido: true, mensaje: 'Recibimos tu firma.' })
  // Solo la firma anterior va a la papelera: el documento de identidad sigue igual.
  assert.deepEqual(google.archivosEnLaPapelera, ['archivo-ficticio-2'])
  assert.deepEqual(google.filasDeDocumentosSubidos.slice(1), [
    ['00000000', 'Documento de identidad', 'archivo-ficticio-1', AHORA_DE_PRUEBA],
    ['00000000', 'Firma', 'archivo-ficticio-2', AHORA_DE_PRUEBA],
    ['00000000', 'Firma', 'archivo-ficticio-3', AHORA_DE_PRUEBA],
  ])
})

test('si no se puede mandar a la papelera el archivo anterior, la subida igual responde que se recibió', async () => {
  // Por ejemplo, si alguien lo borró a mano: el archivo nuevo ya quedó guardado y anotado.
  const google = googleEnMemoria()
  google.filasDeDocumentosSubidos.push(['00000000', 'Firma', 'archivo-borrado-a-mano', AHORA_DE_PRUEBA])
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  const resultado = contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), { subido: true, mensaje: 'Recibimos tu firma.' })
  assert.equal(google.filasDeDocumentosSubidos.length, 3)
  // Al registro va solo el ID del archivo, que no dice de quién es.
  assert.deepEqual(google.avisos, [
    'No se pudo mandar a la papelera el archivo anterior archivo-borrado-a-mano. ' +
      'Error: No se encontró el archivo.',
  ])
})

test('subirDocumento no guarda más de 10 archivos de un egresado en 24 horas, y lo registra sin datos personales', async () => {
  // Para que nadie llene el Drive de la cuenta dueña: con el Drive lleno, la app no
  // podría guardar nada de nadie.
  const google = googleEnMemoria()
  const haceUnaHora = new Date(AHORA_DE_PRUEBA.getTime() - 60 * 60 * 1000)
  const haceUnDiaYUnMinuto = new Date(AHORA_DE_PRUEBA.getTime() - (24 * 60 + 1) * 60 * 1000)
  google.filasDeDocumentosSubidos.push(
    ['00000000', 'Documento de identidad', 'identidad-de-ayer', haceUnDiaYUnMinuto],
    ...Array.from({ length: 9 }, (_, numero) => [
      '00000000',
      'Documento de identidad',
      `identidad-${numero + 1}`,
      haceUnaHora,
    ]),
  )
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  const subirLaFirma = () =>
    contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  const resultados = [subirLaFirma(), subirLaFirma()]

  assert.deepEqual(comoLoRecibeElNavegador(resultados), [
    { subido: true, mensaje: 'Recibimos tu firma.' },
    {
      subido: false,
      mensaje:
        'Llegaste al límite de 10 archivos en 24 horas. Vuelve a intentarlo mañana o escríbenos por WhatsApp.',
    },
  ])
  assert.equal(google.archivosEnDrive.length, 1)
  assert.deepEqual(google.avisos, ['Un egresado llegó al límite de 10 archivos en 24 horas.'])
})

test('subirDocumento guarda y reemplaza con el candado del script tomado', async () => {
  // Dos subidas a la vez leerían el mismo archivo anterior: una dejaría su archivo nuevo
  // fuera de la papelera, aunque ya no es el vigente.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  const subirLaFirma = () =>
    contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
  subirLaFirma()
  const pasos: string[] = []
  const { candado, filasDeDocumentosSubidos } = google
  const { waitLock, releaseLock } = candado
  const { getFileById } = google.globales.DriveApp
  candado.waitLock = (espera: number) => {
    pasos.push('tomar el candado')
    waitLock(espera)
  }
  candado.releaseLock = () => {
    pasos.push('soltar el candado')
    releaseLock()
  }
  filasDeDocumentosSubidos.push = (...filas: unknown[][]) => {
    pasos.push('anotar la fila')
    return Array.prototype.push.apply(filasDeDocumentosSubidos, filas)
  }
  google.globales.DriveApp.getFileById = (id: string) => {
    pasos.push('buscar el anterior para la papelera')
    return getFileById(id)
  }
  google.lecturasDeLaHojaConCandado.length = 0

  subirLaFirma()

  assert.deepEqual(pasos, [
    'tomar el candado',
    'anotar la fila',
    'buscar el anterior para la papelera',
    'soltar el candado',
  ])
  assert.ok(
    google.lecturasDeLaHojaConCandado.includes('leer Documentos subidos'),
    'busca el archivo anterior con el candado tomado',
  )
  assert.deepEqual(google.archivosEnLaPapelera, ['archivo-ficticio-1'])
})

test('subirDocumento con un código vencido o inventado pide volver a ingresar y no guarda', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.subirDocumento({
    sesion: 'codigo-inventado',
    cual: 'firma',
    contenido: enBase64(PNG_FICTICIO),
  })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    subido: false,
    sesionVencida: true,
    mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
  })
  assert.deepEqual(google.archivosEnDrive, [])
  assert.deepEqual(google.filasDeDocumentosSubidos, [TITULOS_DE_DOCUMENTOS_SUBIDOS])
})

test('subirDocumento no guarda si en esa sesión no se aceptó la DJ', async () => {
  // Joel (13/12, pregunta 31): primero la DJ y después el documento y la firma.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  // Como quien llama a la función desde la consola del navegador: una sesión solo
  // entra y otra ve la DJ sin aceptarla.
  const { sesion: sinDeclaracion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  const sinAceptar = verLaDeclaracion(contexto)

  const resultados = [sinDeclaracion, sinAceptar].map((sesion) =>
    contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) }),
  )

  // Vuelve al ingreso: en la página, la DJ solo se ve después de ingresar.
  const primeroLaDeclaracion = {
    subido: false,
    sesionVencida: true,
    mensaje: 'Primero acepta la declaración jurada para subir tus documentos.',
  }
  assert.deepEqual(comoLoRecibeElNavegador(resultados), [primeroLaDeclaracion, primeroLaDeclaracion])
  assert.deepEqual(google.archivosEnDrive, [])
  assert.deepEqual(google.filasDeDocumentosSubidos, [TITULOS_DE_DOCUMENTOS_SUBIDOS])
})

test('si la caché perdió la marca de la DJ aceptada, subirDocumento devuelve al ingreso', async () => {
  // La caché puede borrar una entrada antes de tiempo. En la página la DJ ya no se ve:
  // la única forma de volver a aceptarla es ingresar de nuevo.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  google.cache.remove(`declaracion_${sesion}`)

  const resultado = contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    subido: false,
    sesionVencida: true,
    mensaje: 'Primero acepta la declaración jurada para subir tus documentos.',
  })
  assert.deepEqual(google.archivosEnDrive, [])
})

test('subirDocumento rechaza datos que no son del tipo esperado o son demasiado largos, sin leer el archivo', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  const firma = enBase64(PNG_FICTICIO)
  // Más largo que 10 MB en base64. Si se leyera, el mensaje sería el del tamaño.
  const demasiadoLargo = 'A'.repeat(4 * Math.ceil((10 * 1024 * 1024) / 3) + 4)
  const ilegibles = [
    null,
    'texto suelto',
    { sesion: 123, cual: 'firma', contenido: firma },
    { sesion: 'A'.repeat(101), cual: 'firma', contenido: firma },
    { sesion, cual: 'huella', contenido: firma },
    { sesion, cual: 'firma', contenido: 123 },
    { sesion, cual: 'firma', contenido: '<no es base64>' },
    { sesion, cual: 'firma', contenido: demasiadoLargo },
    { sesion, cual: 'firma' },
  ]

  for (const datos of ilegibles) {
    assert.deepEqual(
      comoLoRecibeElNavegador(contexto.subirDocumento(datos)),
      { subido: false, mensaje: 'No pudimos leer el archivo. Elige otro archivo e inténtalo de nuevo.' },
      JSON.stringify(datos)?.slice(0, 80),
    )
  }
  assert.deepEqual(google.archivosEnDrive, [])
  assert.deepEqual(google.filasDeDocumentosSubidos, [TITULOS_DE_DOCUMENTOS_SUBIDOS])
})

test('subirDocumento rechaza como ilegible un contenido cuyo largo no es múltiplo de 4', async () => {
  // Un base64 completo siempre tiene un largo múltiplo de 4: si no, llegó cortado.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  // 24 bytes dan 32 caracteres sin "=" al final; se corta el último.
  const completo = enBase64([...PNG_FICTICIO, 0x00, 0x00])

  const resultado = contexto.subirDocumento({ sesion, cual: 'firma', contenido: completo.slice(0, -1) })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    subido: false,
    mensaje: 'No pudimos leer el archivo. Elige otro archivo e inténtalo de nuevo.',
  })
  assert.deepEqual(google.archivosEnDrive, [])
})

const ERROR_AL_SUBIR = {
  subido: false,
  mensaje:
    'Tuvimos un problema al guardar tu archivo. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.',
}

test('ante un error inesperado, subirDocumento registra el contexto sin datos personales y muestra un mensaje genérico', async () => {
  const google = googleEnMemoria()
  google.filasDeDocumentosSubidos[0] = ['ID', 'Documento', 'ID del archivo', 'Fecha']
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  const resultado = contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), ERROR_AL_SUBIR)
  assert.deepEqual(google.errores, [
    'No se pudo guardar un archivo subido. Error: A la pestaña Documentos subidos le falta la ' +
      'columna "Fecha de subida". Revisa la fila de títulos.',
  ])
})

test('si no se puede registrar el archivo en "Documentos subidos", lo manda a la papelera', async () => {
  // Sin su fila, nadie sabría de quién es el archivo que quedó en la carpeta.
  const google = googleEnMemoria()
  // Como si Sheets fallara justo al agregar la fila.
  google.filasDeDocumentosSubidos.push = () => {
    throw new Error('Sheets no respondió.')
  }
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  assert.deepEqual(
    google.archivosEnDrive.map((archivo) => archivo.id),
    ['archivo-ficticio-1'],
  )
  assert.deepEqual(google.archivosEnLaPapelera, ['archivo-ficticio-1'])
})

test('subirDocumento no guarda si BD_Inscripciones no está en hora de Lima, y lo registra', async () => {
  // Sheets guarda la fecha en la zona del archivo: fuera de Lima, la hora de subida saldría corrida.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  google.bdInscripciones.zonaHoraria = 'America/Indianapolis'

  const resultado = contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), ERROR_AL_SUBIR)
  assert.deepEqual(google.archivosEnDrive, [])
  assert.deepEqual(google.filasDeDocumentosSubidos, [TITULOS_DE_DOCUMENTOS_SUBIDOS])
  assert.deepEqual(google.errores, [
    'No se pudo guardar un archivo subido. Error: BD_Inscripciones está en la zona horaria ' +
      'America/Indianapolis y debe estar en America/Lima. Cámbiala en Archivo > Configuración.',
  ])
})

test('subirDocumento no guarda si la carpeta no es privada, y lo registra', async () => {
  // Compartida con un enlace o con todo el dominio, cualquiera vería los documentos de identidad.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  const resultados = ['ANYONE_WITH_LINK', 'DOMAIN'].map((acceso) => {
    google.carpetaDeDocumentos.acceso = acceso
    return contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
  })

  assert.deepEqual(comoLoRecibeElNavegador(resultados), [ERROR_AL_SUBIR, ERROR_AL_SUBIR])
  assert.deepEqual(google.archivosEnDrive, [])
  assert.deepEqual(google.errores, [
    'No se pudo guardar un archivo subido. Error: La carpeta de documentos está compartida ' +
      '(ANYONE_WITH_LINK) y debe ser privada. Deja su acceso general en "Restringido".',
    'No se pudo guardar un archivo subido. Error: La carpeta de documentos está compartida ' +
      '(DOMAIN) y debe ser privada. Deja su acceso general en "Restringido".',
  ])
})

test('confirmarDatos con un código vencido o inventado pide volver a ingresar y no escribe', async () => {
  // La caché borra el código a la hora (o antes): un código vencido ya no está, como uno inventado.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.confirmarDatos({
    sesion: 'codigo-inventado',
    ...SIN_CAMBIOS,
    correoPersonal: 'nuevo@example.com',
  })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    confirmado: false,
    sesionVencida: true,
    mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
  })
  assert.deepEqual(google.filasDeDatosActualizados, [TITULOS_DE_DATOS_ACTUALIZADOS])
})

test('confirmarDatos con un dato inválido responde el mensaje amable y no escribe', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)

  const resultado = contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS, celular: '12345' })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    confirmado: false,
    mensaje:
      'Revisa tu celular: escribe sus 9 dígitos o, si es de otro país, el número con "+" ' +
      'y el código del país.',
  })
  assert.deepEqual(google.filasDeDatosActualizados, [TITULOS_DE_DATOS_ACTUALIZADOS])
})

test('confirmarDatos rechaza datos que no son texto o son demasiado largos', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  const ilegibles = [
    null,
    'texto suelto',
    { ...SIN_CAMBIOS, sesion: 123 },
    { sesion, ...SIN_CAMBIOS, celular: undefined },
    { sesion, ...SIN_CAMBIOS, nombres: ['Egresada'] },
    { sesion, ...SIN_CAMBIOS, nombres: 'A'.repeat(101) },
  ]

  for (const datos of ilegibles) {
    assert.deepEqual(
      comoLoRecibeElNavegador(contexto.confirmarDatos(datos)),
      {
        confirmado: false,
        mensaje: 'Revisa tus datos: escribe solo tus nombres, tus apellidos, tu correo y tu celular.',
      },
      JSON.stringify(datos),
    )
  }
  assert.deepEqual(google.filasDeDatosActualizados, [TITULOS_DE_DATOS_ACTUALIZADOS])
})

test('ante un error inesperado, confirmarDatos registra el contexto sin datos personales y muestra un mensaje genérico', async () => {
  const [titulos = [], fila = []] = FILAS_DE_PRUEBA_BD_EGRESADOS
  const sinCorreo = titulos.map((titulo) => (titulo === 'Correo personal' ? 'Otro título' : titulo))
  const google = googleEnMemoria([sinCorreo, fila])
  google.cache.put('sesion_codigo-valido', '00000000', 3600)
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.confirmarDatos({
    sesion: 'codigo-valido',
    ...SIN_CAMBIOS,
    correoPersonal: 'nuevo@example.com',
  })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    confirmado: false,
    mensaje:
      'Tuvimos un problema al guardar tus datos. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.',
  })
  assert.deepEqual(google.errores, [
    'No se pudieron confirmar los datos. Error: A BD_Egresados le falta la columna "Correo personal". Revisa la fila de títulos.',
  ])
})

test('al volver a entrar, el egresado ve sus datos actualizados', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({
    sesion,
    ...SIN_CAMBIOS,
    nombres: 'Egresada Corregida',
    correoPersonal: 'nuevo@example.com',
  })

  const alVolver = comoLoRecibeElNavegador(contexto.ingresarALaApp(DATOS_CORRECTOS))

  assert.deepEqual(alVolver, {
    ...BIENVENIDA,
    mensaje: 'Bienvenido(a), Egresada Corregida',
    datos: { ...BIENVENIDA.datos, nombres: 'Egresada Corregida', correoPersonal: 'n*****@example.com' },
    sesion: 'sesion-ficticia-2',
  })
})

test('ingresarALaApp reconoce a un egresado cuya fecha de nacimiento llega como texto dd/mm/aaaa, como la entrega BD_Admisión', async () => {
  // En la hoja real, BD_Admisión convierte la fecha con TEXT(...;"dd/mm/yyyy") y
  // BD_Egresados la trae con XLOOKUP: Sheets la entrega como texto, no como fecha.
  const [titulos = [], fila = []] = FILAS_DE_PRUEBA_BD_EGRESADOS
  const fechaComoTexto = fila.map((celda) => (celda instanceof Date ? '15/03/1990' : celda))
  const contexto = await cargarPaquete(googleEnMemoria([titulos, fechaComoTexto]).globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), BIENVENIDA)
})

test('ingresarALaApp no deja entrar con 30/12/1899, que es como TEXT escribe una fecha de nacimiento vacía', async () => {
  // TEXT(celda vacía;"dd/mm/yyyy") da "30/12/1899": quien conociera solo el documento
  // de alguien sin fecha registrada podría entrar con esa fecha.
  const [titulos = [], fila = []] = FILAS_DE_PRUEBA_BD_EGRESADOS
  const fechaVaciaConvertida = fila.map((celda) => (celda instanceof Date ? '30/12/1899' : celda))
  const contexto = await cargarPaquete(googleEnMemoria([titulos, fechaVaciaConvertida]).globales)

  const resultado = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: '30/12/1899' })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    reconocido: false,
    mensaje:
      'No encontramos tus datos. Revisa tu documento y tu fecha de nacimiento, o escríbenos por WhatsApp',
  })
})

test('ingresarALaApp cuenta los intentos fallidos en las propiedades del script con una clave HMAC, sin el documento', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(FECHA_EQUIVOCADA)
  contexto.ingresarALaApp(FECHA_EQUIVOCADA)

  const clave =
    'intentos_' + createHmac('sha256', SECRETO_DE_PRUEBA).update('00000000').digest('hex')
  const cuenta = JSON.parse(google.propiedades.getProperty(clave) ?? '{}')
  assert.deepEqual(cuenta, { cantidad: 2, bloqueadoHasta: null, ultimoFallo: AHORA })
  const loGuardado = JSON.stringify([...google.propiedades.valores])
  assert.equal(loGuardado.includes('00000000'), false)
})

const UN_MINUTO = 60 * 1000
const UNA_HORA = 60 * UN_MINUTO

function intentosDeHace(horas: number): string {
  return JSON.stringify({
    cantidad: 3,
    bloqueadoHasta: null,
    ultimoFallo: AHORA - horas * UNA_HORA,
  })
}

test('ingresarALaApp borra los intentos de cualquier documento con 24 horas o más desde su último fallo', async () => {
  const google = googleEnMemoria()
  google.propiedades.valores.set('intentos_de-otro-documento-hace-25-horas', intentosDeHace(25))
  google.propiedades.valores.set('intentos_de-otro-documento-hace-1-hora', intentosDeHace(1))
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(DATOS_CORRECTOS)

  const clavesDeIntentos = [...google.propiedades.valores.keys()].filter((clave) =>
    clave.startsWith('intentos_'),
  )
  assert.deepEqual(clavesDeIntentos, ['intentos_de-otro-documento-hace-1-hora'])
})

test('un registro de intentos ilegible de otro documento no impide entrar: se borra', async () => {
  const google = googleEnMemoria()
  for (const [i, ilegible] of ['{dañado', 'null', ''].entries()) {
    google.propiedades.valores.set(`intentos_ilegible-${i}`, ilegible)
  }
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), BIENVENIDA)
  const clavesDeIntentos = [...google.propiedades.valores.keys()].filter((clave) =>
    clave.startsWith('intentos_'),
  )
  assert.deepEqual(clavesDeIntentos, [])
})

test('ingresarALaApp limpia los intentos vencidos con el candado del script tomado', async () => {
  const google = googleEnMemoria()
  google.propiedades.valores.set('intentos_vencido', intentosDeHace(25))
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.equal(google.propiedades.valores.has('intentos_vencido'), false)
  assert.deepEqual(google.usosSinCandado, [])
})

test('después de limpiar, ingresarALaApp anota la hora y el ingreso siguiente no vuelve a limpiar', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(DATOS_CORRECTOS)
  google.propiedades.valores.set('intentos_vencido', intentosDeHace(25))
  contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.equal(google.propiedades.valores.has('intentos_vencido'), true)
})

test('ingresarALaApp limpia los intentos vencidos como mucho una vez por hora', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const limpiarHace = (minutos: number) => {
    google.propiedades.valores.set('ultima_limpieza_de_intentos', String(AHORA - minutos * UN_MINUTO))
    google.propiedades.valores.set('intentos_vencido', intentosDeHace(25))
  }

  limpiarHace(59)
  contexto.ingresarALaApp(DATOS_CORRECTOS)
  const quedaAntesDeUnaHora = google.propiedades.valores.has('intentos_vencido')
  limpiarHace(60)
  contexto.ingresarALaApp(DATOS_CORRECTOS)
  const quedaAlCumplirUnaHora = google.propiedades.valores.has('intentos_vencido')

  assert.equal(quedaAntesDeUnaHora, true)
  assert.equal(quedaAlCumplirUnaHora, false)
})

// Una limpieza reciente: el ingreso no vuelve a limpiar ni a guardar la marca.
function conLimpiezaReciente(google: ReturnType<typeof googleEnMemoria>) {
  google.propiedades.valores.set('ultima_limpieza_de_intentos', String(AHORA))
  return google
}

test('si no se puede guardar el intento, ingresarALaApp no revela si la fecha era correcta', async () => {
  const google = conLimpiezaReciente(googleEnMemoria())
  google.propiedades.lleno = true // falla al guardar el intento
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), ERROR_INESPERADO)
})

test('un ingreso correcto borra los intentos guardados en lugar de guardar una cuenta en cero', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(FECHA_EQUIVOCADA)
  contexto.ingresarALaApp(DATOS_CORRECTOS)

  const clavesDeIntentos = [...google.propiedades.valores.keys()].filter((clave) =>
    clave.startsWith('intentos_'),
  )
  assert.deepEqual(clavesDeIntentos, [])
})

test('ingresarALaApp rechaza datos que no son texto o son demasiado largos, sin contarlos como intento', async () => {
  const datosIlegibles = [
    null,
    'texto suelto',
    { documento: 7, fechaNacimiento: '15/03/1990' },
    { documento: '00000000', fechaNacimiento: { dia: 15 } },
    { documento: '0'.repeat(31), fechaNacimiento: '15/03/1990' },
  ]
  for (const datos of datosIlegibles) {
    const google = googleEnMemoria()
    const contexto = await cargarPaquete(google.globales)
    const propiedadesAntes = [...google.propiedades.valores.keys()]

    const resultado = contexto.ingresarALaApp(datos)

    assert.deepEqual(
      comoLoRecibeElNavegador(resultado),
      {
        reconocido: false,
        mensaje:
          'Revisa tus datos: escribe solo tu número de documento y tu fecha de nacimiento.',
      },
      JSON.stringify(datos),
    )
    assert.deepEqual(
      [...google.propiedades.valores.keys()],
      propiedadesAntes,
      `no cuenta ${JSON.stringify(datos)}`,
    )
  }
})

test('ante un error inesperado, ingresarALaApp registra el contexto sin documento ni fecha y muestra un mensaje genérico', async () => {
  const sinLaColumnaNombres = [
    ['ID', 'Fecha de nacimiento'],
    ['00000000', new Date('1990-03-15T05:00:00Z')],
  ]
  const google = googleEnMemoria(sinLaColumnaNombres)
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), ERROR_INESPERADO)
  assert.deepEqual(google.errores, [
    'No se pudo atender un ingreso. Error: A BD_Egresados le falta la columna "Nombres". Revisa la fila de títulos.',
  ])
})

test('ingresarALaApp registra cuántas filas de BD_Egresados no tienen fecha, sin datos personales', async () => {
  const conDosFilasSinFecha = [
    ...FILAS_DE_PRUEBA_BD_EGRESADOS,
    ['00000001', '', 'Egresado Sin Fecha', MSC, ...CONTACTO_EN_LA_HOJA],
    // El texto dd/mm/aaaa sí vale (así llega de BD_Admisión); otro formato, no.
    ['00000002', '1990-03-15', 'Egresada Con Fecha En Otro Formato', MSC, ...CONTACTO_EN_LA_HOJA],
  ]
  const google = googleEnMemoria(conDosFilasSinFecha)
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(google.avisos, [
    'BD_Egresados tiene 2 filas sin una fecha de nacimiento válida: esas personas no pueden ingresar.',
  ])
})

test('ingresarALaApp lee y guarda los intentos con el candado del script tomado', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(FECHA_EQUIVOCADA)

  assert.deepEqual(google.usosSinCandado, [])
  assert.equal(google.candado.tomado, false, 'suelta el candado al terminar')
})

test('ingresarALaApp lee BD_Egresados antes de tomar el candado del script', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), BIENVENIDA)
  assert.deepEqual(google.lecturasDeLaHojaConCandado, [])
})

test('ingresarALaApp suelta el candado del script aunque el ingreso falle', async () => {
  const google = conLimpiezaReciente(googleEnMemoria())
  google.propiedades.lleno = true // falla al guardar el intento, con el candado tomado
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.ingresarALaApp(FECHA_EQUIVOCADA)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), ERROR_INESPERADO)
  assert.equal(google.candado.tomado, false)
})

test('ingresarALaApp no deja continuar a un egresado marcado con deuda en la pestaña Deudas de BD_Inscripciones', async () => {
  const deudas = [
    ['ID', 'Deuda'],
    ['00000000', 'con deuda'],
  ]
  const google = googleEnMemoria(FILAS_DE_PRUEBA_BD_EGRESADOS, deudas)
  const contexto = await cargarPaquete(google.globales)

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    reconocido: true,
    puedeInscribirse: false,
    mensaje:
      'Hola, Egresada de Prueba. Tienes una deuda pendiente con la USMP, así que por ahora no ' +
      'puedes inscribirte. Escribe a pagos@usmpvirtual.edu.pe para conocer el concepto, la mora ' +
      'y otros detalles.',
  })
  assert.deepEqual(google.lecturasDeLaHojaConCandado, [], 'lee las hojas antes de tomar el candado')
})

test('ingresarALaApp lleva al registro el aviso de marcas desconocidas en Deudas', async () => {
  const deudas = [
    ['ID', 'Deuda'],
    ['00000001', 'debe'],
  ]
  const google = googleEnMemoria(FILAS_DE_PRUEBA_BD_EGRESADOS, deudas)
  const contexto = await cargarPaquete(google.globales)

  contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(google.avisos, [
    'Filas de la pestaña Deudas con una marca desconocida: 1. No cuentan como deuda; ' +
      'usa "con deuda" o "sin deuda".',
  ])
})

test('si el cierre se mueve en BD_Calendario, ingresarALaApp deja entrar hasta el final de ese día y al día siguiente ya no', async () => {
  const [titulos = [], , piloto = []] = FILAS_DE_PRUEBA_BD_CALENDARIO
  const nuevoCierre = new Date('2027-02-17T00:00:00-05:00')
  const conElCierreMovido = [titulos, [...piloto.slice(0, 2), nuevoCierre, ...piloto.slice(3)]]
  const google = googleEnMemoria(undefined, undefined, conElCierreMovido)
  const ingresarEl = async (fechaYHora: string) =>
    (await cargarPaquete(google.globales, new Date(fechaYHora))).ingresarALaApp(DATOS_CORRECTOS)

  const enElUltimoMinuto = await ingresarEl('2027-02-17T23:59:59-05:00')
  const alDiaSiguiente = await ingresarEl('2027-02-18T00:00:00-05:00')

  assert.deepEqual(comoLoRecibeElNavegador(enElUltimoMinuto), BIENVENIDA)
  assert.equal(alDiaSiguiente.reconocido, false)
  assert.match(alDiaSiguiente.mensaje, /^Las inscripciones están cerradas\./)
})

test('antes de que abra la convocatoria, ingresarALaApp dice las fechas de BD_Calendario', async () => {
  // Cerró el piloto y BD_Calendario ya tiene la convocatoria de abril.
  const contexto = await cargarPaquete(
    googleEnMemoria().globales,
    new Date('2027-02-04T00:00:00-05:00'),
  )

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    reconocido: false,
    mensaje:
      'Las inscripciones están cerradas. El periodo de inscripción va del lunes 5 de abril de ' +
      '2027 al viernes 30 de abril de 2027, hora de Lima.',
  })
})

test('con ABRIR_ANTES_PARA_PRUEBAS en "si", ingresarALaApp deja entrar antes del 21/12, pero no después del 03/02', async () => {
  // Solo el piloto: con otra convocatoria por abrir, la propiedad también la abriría antes.
  const [titulos = [], , piloto = []] = FILAS_DE_PRUEBA_BD_CALENDARIO
  const google = googleEnMemoria(undefined, undefined, [titulos, piloto])
  google.propiedades.valores.set('ABRIR_ANTES_PARA_PRUEBAS', 'si')
  const antesDeAbrir = await cargarPaquete(google.globales, new Date('2026-12-20T10:00:00-05:00'))
  const alCerrar = await cargarPaquete(google.globales, new Date('2027-02-04T00:00:00-05:00'))

  const resultadoAntesDeAbrir = antesDeAbrir.ingresarALaApp(DATOS_CORRECTOS)
  const resultadoAlCerrar = alCerrar.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultadoAntesDeAbrir), BIENVENIDA)
  assert.deepEqual(comoLoRecibeElNavegador(resultadoAlCerrar), SIN_CONVOCATORIA)
})

test('cuando ABRIR_ANTES_PARA_PRUEBAS abre antes de tiempo, ingresarALaApp lo anota en el registro', async () => {
  const antesDeAbrir = googleEnMemoria()
  const yaAbierto = googleEnMemoria()
  for (const google of [antesDeAbrir, yaAbierto]) {
    google.propiedades.valores.set('ABRIR_ANTES_PARA_PRUEBAS', 'si')
  }
  const contextoAntesDeAbrir = await cargarPaquete(
    antesDeAbrir.globales,
    new Date('2026-12-20T10:00:00-05:00'),
  )
  const contextoYaAbierto = await cargarPaquete(yaAbierto.globales, AHORA_DE_PRUEBA)

  contextoAntesDeAbrir.ingresarALaApp(DATOS_CORRECTOS)
  contextoYaAbierto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(antesDeAbrir.avisos, [
    'Inscripciones abiertas antes de su fecha en BD_Calendario por ABRIR_ANTES_PARA_PRUEBAS: ' +
      'úsala solo en la copia de prueba, nunca con datos reales.',
  ])
  assert.deepEqual(yaAbierto.avisos, [], 'desde el 21/12 la propiedad no cambia nada')
})

test('sin ABRIR_ANTES_PARA_PRUEBAS, ingresarALaApp muestra "inscripciones cerradas" antes del 21/12', async () => {
  const contexto = await cargarPaquete(
    googleEnMemoria().globales,
    new Date('2026-12-20T10:00:00-05:00'),
  )

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), INSCRIPCIONES_CERRADAS)
})

test('fuera de fechas, ingresarALaApp responde "inscripciones cerradas" y solo abre BD_Calendario', async () => {
  const google = googleEnMemoria()
  const hojasAbiertas: string[] = []
  const globales = {
    ...google.globales,
    SpreadsheetApp: {
      openById(id: string) {
        hojasAbiertas.push(id)
        return google.globales.SpreadsheetApp.openById(id)
      },
    },
  }
  const contexto = await cargarPaquete(globales, new Date('2026-12-20T10:00:00-05:00'))

  const resultado = contexto.ingresarALaApp(DATOS_CORRECTOS)

  assert.deepEqual(comoLoRecibeElNavegador(resultado), INSCRIPCIONES_CERRADAS)
  assert.deepEqual(hojasAbiertas, [google.propiedades.getProperty('ID_BD_CALENDARIO')])
})

test('ingresarALaApp no atiende el ingreso si falta una propiedad del script obligatoria', async () => {
  for (const propiedad of [
    'ID_BD_CALENDARIO',
    'SECRETO_INTENTOS',
    'ID_BD_EGRESADOS',
    'ID_BD_INSCRIPCIONES',
  ]) {
    const google = googleEnMemoria()
    google.propiedades.valores.delete(propiedad)
    const contexto = await cargarPaquete(google.globales)

    const resultado = contexto.ingresarALaApp(FECHA_EQUIVOCADA)

    assert.deepEqual(comoLoRecibeElNavegador(resultado), ERROR_INESPERADO)
    assert.deepEqual(
      google.errores,
      [`No se pudo atender un ingreso. Error: Falta la propiedad del script ${propiedad}.`],
      `sin ${propiedad}`,
    )
  }
})
