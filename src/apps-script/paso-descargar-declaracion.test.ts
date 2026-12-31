import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

import {
  comoLoRecibeElNavegador,
  googleEnMemoria,
  htmlDelPdf,
  TITULOS_DE_DOCUMENTOS_SUBIDOS,
} from '../test/dobles-de-google.ts'
import { AHORA_DE_PRUEBA, cargarPaquete } from '../test/paquete.ts'
import {
  CARA_DEL_DNI,
  FOTO_JPG,
  hojasDe,
  PDF_CON_CONTRASENA,
  pdfFicticio,
  pngLiso,
} from '../test/archivos-ficticios.ts'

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
// Archivos ficticios, con los primeros bytes de cada formato. El documento de identidad
// es un PDF de verdad, de una página: la DJ se guarda unida con él (H7b).
const PDF_FICTICIO = [...(await pdfFicticio(CARA_DEL_DNI))]
const PNG_FICTICIO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('firma ficticia')]
const JPG_FICTICIO = [0xff, 0xd8, 0xff, ...Buffer.from('foto de una firma ficticia')]
const enBase64 = (bytes: number[]) => Buffer.from(bytes).toString('base64')
// Apps Script guarda los bytes con signo (de -128 a 127); pdf-lib los lee sin signo.
const sinSigno = (bytes: readonly number[]) => Uint8Array.from(bytes, (byte) => byte & 0xff)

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

  await contexto.descargarDeclaracion({ sesion })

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

test('descargarDeclaracion guarda en la carpeta privada un solo PDF: la DJ y después el documento de identidad', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  // Un PDF de verdad, con una cara del documento en cada página.
  const documentoDeIdentidad = await pdfFicticio(CARA_DEL_DNI, CARA_DEL_DNI)
  contexto.subirDocumento({
    sesion,
    cual: 'documentoDeIdentidad',
    contenido: Buffer.from(documentoDeIdentidad).toString('base64'),
  })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  await contexto.descargarDeclaracion({ sesion })

  // Joel (14/12): la DJ firmada en la hoja 1 y las dos caras del documento en la hoja 2,
  // del tamaño de la hoja de la DJ (la del doble de HtmlService es A4).
  const guardado = google.archivosEnDrive[2]?.bytes ?? []
  assert.match(htmlDelPdf(guardado), /Yo, Egresada de Prueba Ficticia Inventada/)
  assert.deepEqual(await hojasDe(sinSigno(guardado)), [
    { medida: [595, 842], dibujosTraidos: 0 },
    { medida: [595, 842], dibujosTraidos: 2 },
  ])
})

test('con una foto del documento de identidad, también guarda la DJ y el documento en un solo PDF', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  contexto.subirDocumento({
    sesion,
    cual: 'documentoDeIdentidad',
    contenido: Buffer.from(FOTO_JPG).toString('base64'),
  })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  await contexto.descargarDeclaracion({ sesion })

  const guardado = google.archivosEnDrive[2]?.bytes ?? []
  assert.match(htmlDelPdf(guardado), /Yo, Egresada de Prueba Ficticia Inventada/)
  assert.deepEqual(await hojasDe(sinSigno(guardado)), [
    { medida: [595, 842], dibujosTraidos: 0 },
    { medida: [595, 842], dibujosTraidos: 1 },
  ])
})

test('si el documento de identidad no se puede leer, guarda la DJ sola, la entrega y lo registra sin datos personales', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  // Empieza como un PDF, que es lo que revisa H6 al subirlo, pero está dañado.
  const danado = [...Buffer.from('%PDF-1.7\nun documento dañado')]
  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(danado) })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  const resultado = comoLoRecibeElNavegador(await contexto.descargarDeclaracion({ sesion }))

  // El egresado descarga su DJ como siempre; la carpeta guarda la DJ sola, de una hoja.
  assert.equal((resultado as { descargado: boolean }).descargado, true)
  const guardado = google.archivosEnDrive[2]?.bytes ?? []
  assert.match(htmlDelPdf(guardado), /Yo, Egresada de Prueba Ficticia Inventada/)
  assert.deepEqual(await hojasDe(sinSigno(guardado)), [{ medida: [595, 842], dibujosTraidos: 0 }])
  // El documento sigue en la carpeta como se subió: el registro dice cuál es por su ID en
  // Drive, sin el número de documento ni el nombre del egresado.
  assert.deepEqual(google.errores, [
    'Se guardó la DJ sin el documento de identidad, que no se pudo leer (está dañado). Archivo: archivo-ficticio-1',
  ])
})

test('si el documento de identidad tiene contraseña, el registro dice el motivo, sin datos personales', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  const conContrasena = [...Buffer.from(PDF_CON_CONTRASENA)]
  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(conContrasena) })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  await contexto.descargarDeclaracion({ sesion })

  // El motivo lo escribe el sistema, no sale del archivo: así se sabe qué pedirle al
  // egresado sin abrir su documento.
  assert.deepEqual(google.errores, [
    'Se guardó la DJ sin el documento de identidad, que no se pudo leer (tiene contraseña). Archivo: archivo-ficticio-1',
  ])
})

test('si el documento guardado ya no es PDF, PNG ni JPG (alguien lo cambió a mano en Drive), guarda la DJ sola', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
  // Alguien con acceso a la carpeta reemplaza el contenido del documento por un texto.
  const documentoEnDrive = google.archivosEnDrive[0]?.bytes ?? []
  documentoEnDrive.splice(0, documentoEnDrive.length, ...Buffer.from('un texto cualquiera'))

  const resultado = comoLoRecibeElNavegador(await contexto.descargarDeclaracion({ sesion }))

  assert.equal((resultado as { descargado: boolean }).descargado, true)
  const guardado = google.archivosEnDrive[2]?.bytes ?? []
  assert.deepEqual(await hojasDe(sinSigno(guardado)), [{ medida: [595, 842], dibujosTraidos: 0 }])
  assert.deepEqual(google.errores, [
    'Se guardó la DJ sin el documento de identidad, que no se pudo leer (no es PDF, PNG ni JPG). Archivo: archivo-ficticio-1',
  ])
})

test('descargarDeclaracion arma la DJ con la firma vigente y los datos que el egresado confirmó en la sesión', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS, apellidoMaterno: 'Corregida', celular: '900000456' })
  contexto.aceptarDeclaracion({ sesion, acepto: true })
  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
  // Reemplaza la firma por una foto: vale la última.
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(JPG_FICTICIO) })

  await contexto.descargarDeclaracion({ sesion })

  const html = htmlDelPdf(google.archivosEnDrive[3]?.bytes ?? [])
  const { document } = new JSDOM(html).window
  // Una línea por dato, en el orden del Anexo 3 (H16).
  assert.match(
    document.getElementById('datos-del-egresado')?.textContent?.replace(/\s+/g, ' ') ?? '',
    /Yo, Egresada de Prueba Ficticia Corregida Identificado\(a\) con documento N\.º 00000000 .* Correo electrónico: egresada@example\.com Teléfono: 900000456/,
  )
  assert.equal(
    document.querySelector('#firma img')?.getAttribute('src'),
    `data:image/jpeg;base64,${enBase64(JPG_FICTICIO)}`,
  )
})

test('descargarDeclaracion pone la firma de la DJ con su medida en el recuadro', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)
  contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) })
  // Una firma de 600 × 300 píxeles: el alto la limita a 70 píxeles (H16).
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64([...pngLiso(600, 300)]) })

  await contexto.descargarDeclaracion({ sesion })

  const html = htmlDelPdf(google.archivosEnDrive.at(-1)?.bytes ?? [])
  const firma = new JSDOM(html).window.document.querySelector('#firma img')
  assert.deepEqual([firma?.getAttribute('width'), firma?.getAttribute('height')], ['140', '70'])
})

const LOGO_FICTICIO = [-119,0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('logo ficticio')]

test('el empaquetado lleva la letra Poppins a la DJ que se descarga', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  await contexto.descargarDeclaracion({ sesion: subirLosDocumentos(contexto) })

  // La misma letra de la landing (H3), normal y negrita.
  const html = htmlDelPdf(google.archivosEnDrive.at(-1)?.bytes ?? [])
  const estilos = new JSDOM(html).window.document.querySelector('style')?.textContent ?? ''
  for (const peso of [400, 700]) {
    const ruta = new URL(`../landing/fuentes/poppins-latin-${peso}-normal.woff2`, import.meta.url)
    const letra = (await readFile(ruta)).toString('base64')
    assert.ok(estilos.includes(`url(data:font/woff2;base64,${letra})`), `falta Poppins ${peso}`)
  }
})

test('descargarDeclaracion pone en la DJ el logo de la propiedad ID_LOGO_CORREO', async () => {
  const google = googleEnMemoria()
  google.archivosEnDrive.push({
    id: 'id-de-prueba-del-logo',
    carpeta: 'id-de-prueba-de-la-carpeta-de-imagenes',
    nombre: 'logo-usmp-virtual-rojo.png',
    tipo: 'image/png',
    bytes: LOGO_FICTICIO,
  })
  google.propiedades.setProperty('ID_LOGO_CORREO', 'id-de-prueba-del-logo')
  const contexto = await cargarPaquete(google.globales)

  await contexto.descargarDeclaracion({ sesion: subirLosDocumentos(contexto) })

  // El último archivo guardado es el PDF único, con la DJ primero.
  const html = htmlDelPdf(google.archivosEnDrive.at(-1)?.bytes ?? [])
  assert.equal(
    new JSDOM(html).window.document.querySelector('#logo img')?.getAttribute('src'),
    `data:image/png;base64,${enBase64(LOGO_FICTICIO.map((byte) => byte & 0xff))}`,
  )
})

test('volver a descargar manda a la papelera el PDF anterior', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = subirLosDocumentos(contexto)

  await contexto.descargarDeclaracion({ sesion })
  await contexto.descargarDeclaracion({ sesion })

  // Queda un solo PDF de la DJ fuera de la papelera: el último.
  assert.deepEqual(google.archivosEnLaPapelera, ['archivo-ficticio-3'])
  assert.equal(google.archivosEnDrive[3]?.nombre, 'declaracion-jurada-sesion-ficticia-5.pdf')
})

const FALTAN_DOCUMENTOS = {
  descargado: false,
  mensaje: 'Primero sube tu documento de identidad y tu firma para armar tu declaración jurada.',
}

test('sin documento de identidad o sin firma subidos, descargarDeclaracion pide subirlos y no arma nada', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = aceptarLaDeclaracion(contexto)

  const sinNada = await contexto.descargarDeclaracion({ sesion })
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
  const soloConLaFirma = await contexto.descargarDeclaracion({ sesion })

  // Pregunta 31: la DJ se arma al final, con el documento de identidad ya subido.
  assert.deepEqual(comoLoRecibeElNavegador(sinNada), FALTAN_DOCUMENTOS)
  assert.deepEqual(comoLoRecibeElNavegador(soloConLaFirma), FALTAN_DOCUMENTOS)
  assert.deepEqual(
    google.archivosEnDrive.map((archivo) => archivo.nombre),
    ['firma-sesion-ficticia-2.png'],
  )
})

test('descargarDeclaracion con un código vencido o inventado pide volver a ingresar y no arma nada', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  subirLosDocumentos(contexto)

  const resultado = await contexto.descargarDeclaracion({ sesion: 'codigo-inventado' })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    descargado: false,
    sesionVencida: true,
    mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
  })
  assert.equal(google.archivosEnDrive.length, 2)
})

test('descargarDeclaracion no arma la DJ si en esa sesión no se aceptó la DJ', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  subirLosDocumentos(contexto)
  // Otra sesión, que solo confirmó los datos: como quien llama desde la consola del navegador.
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS })

  const resultado = await contexto.descargarDeclaracion({ sesion })

  // En la página la DJ ya no se ve: vuelve al ingreso para aceptarla de nuevo.
  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    descargado: false,
    sesionVencida: true,
    mensaje: 'Primero acepta la declaración jurada para descargarla.',
  })
  assert.equal(google.archivosEnDrive.length, 2)
})

test('descargarDeclaracion rechaza datos que no son del tipo esperado como un código inventado', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  subirLosDocumentos(contexto)

  const resultados = await Promise.all(
    [null, 'sesion-ficticia-1', {}, { sesion: 1 }, { sesion: 'x'.repeat(101) }].map(
      async (datos) => comoLoRecibeElNavegador(await contexto.descargarDeclaracion(datos)),
    ),
  )

  for (const resultado of resultados) {
    assert.deepEqual(resultado, {
      descargado: false,
      sesionVencida: true,
      mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
    })
  }
  assert.equal(google.archivosEnDrive.length, 2)
})

test('ante un error inesperado, descargarDeclaracion registra el contexto sin datos personales y muestra un mensaje genérico', async () => {
  const google = googleEnMemoria()
  const sinConversiones = {
    createHtmlOutput() {
      throw new Error('Se superó la cuota diaria de conversiones.')
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, HtmlService: sinConversiones })
  const sesion = subirLosDocumentos(contexto)

  const resultado = await contexto.descargarDeclaracion({ sesion })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    descargado: false,
    mensaje:
      'Tuvimos un problema al armar tu declaración jurada. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.',
  })
  assert.deepEqual(google.errores, [
    'No se pudo armar la declaración jurada en PDF. Error: Se superó la cuota diaria de conversiones.',
  ])
})

const MENSAJE_LIMITE_DE_DESCARGAS =
  'Hoy ya no podemos armar otra declaración jurada: cada descarga cuenta para el límite de 10 archivos en 24 horas. Vuelve a intentarlo mañana o escríbenos por WhatsApp.'

test('descargarDeclaracion no guarda ni entrega la DJ si el egresado llegó al tope de 10 archivos en 24 horas', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = subirLosDocumentos(contexto)
  for (let vez = 0; vez < 7; vez++) {
    contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
  }
  // Con 9 archivos, esta DJ es el décimo.
  await contexto.descargarDeclaracion({ sesion })

  const resultado = await contexto.descargarDeclaracion({ sesion })

  // El PDF de la DJ cuenta como un archivo más en la carpeta (H6).
  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    descargado: false,
    mensaje: MENSAJE_LIMITE_DE_DESCARGAS,
  })
  assert.equal(google.archivosEnDrive.length, 10)
})

test('tras el tope de 10 archivos en 24 horas, descargarDeclaracion no arma el PDF', async () => {
  // Armar el PDF con una firma de varios MB es lo más pesado: quien llama una y otra vez
  // no debe hacer trabajar al servidor de balde.
  const google = googleEnMemoria()
  let conversiones = 0
  const htmlServiceQueCuenta = {
    createHtmlOutput(html: string) {
      conversiones += 1
      return google.globales.HtmlService.createHtmlOutput(html)
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, HtmlService: htmlServiceQueCuenta })
  const sesion = subirLosDocumentos(contexto)
  for (let vez = 0; vez < 8; vez++) {
    contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })
  }

  const resultado = await contexto.descargarDeclaracion({ sesion })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    descargado: false,
    mensaje: MENSAJE_LIMITE_DE_DESCARGAS,
  })
  assert.equal(conversiones, 0)
})

test('descargarDeclaracion no guarda si la carpeta no es privada o si BD_Inscripciones no está en hora de Lima, y lo registra', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = subirLosDocumentos(contexto)

  google.carpetaDeDocumentos.acceso = 'ANYONE_WITH_LINK'
  const conLaCarpetaCompartida = await contexto.descargarDeclaracion({ sesion })
  google.carpetaDeDocumentos.acceso = 'PRIVATE'
  google.bdInscripciones.zonaHoraria = 'America/New_York'
  const fueraDeLima = await contexto.descargarDeclaracion({ sesion })

  const ERROR_AL_DESCARGAR = {
    descargado: false,
    mensaje:
      'Tuvimos un problema al armar tu declaración jurada. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.',
  }
  assert.deepEqual(comoLoRecibeElNavegador(conLaCarpetaCompartida), ERROR_AL_DESCARGAR)
  assert.deepEqual(comoLoRecibeElNavegador(fueraDeLima), ERROR_AL_DESCARGAR)
  assert.equal(google.archivosEnDrive.length, 2)
  assert.equal(google.errores.length, 2)
  assert.match(google.errores[0] ?? '', /debe ser privada/)
  assert.match(google.errores[1] ?? '', /debe estar en America\/Lima/)
})

test('al volver a entrar, descargarDeclaracion pide subir otra vez la firma y no arma la DJ', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  subirLosDocumentos(contexto)
  // Otro día u otra computadora, o alguien que conoce su documento y su fecha de
  // nacimiento: vuelve a pasar por los datos y por la DJ, sin subir nada.
  const sesion = aceptarLaDeclaracion(contexto)

  const resultado = await contexto.descargarDeclaracion({ sesion })

  // Pregunta 34: quien no subió la firma en esta sesión no se lleva la de otro.
  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    descargado: false,
    mensaje: 'Para proteger tu firma, súbela otra vez y luego descarga tu declaración jurada.',
  })
  assert.equal(google.archivosEnDrive.length, 2)
})

test('al volver a entrar y subir otra vez la firma, descarga la DJ sin subir de nuevo el documento de identidad', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  subirLosDocumentos(contexto)
  const sesion = aceptarLaDeclaracion(contexto)
  contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(JPG_FICTICIO) })

  const resultado = comoLoRecibeElNavegador(await contexto.descargarDeclaracion({ sesion }))

  assert.equal((resultado as { descargado: boolean }).descargado, true)
  // Con la firma que acaba de subir. En Drive: documento, firma, firma nueva y DJ.
  const html = htmlDelPdf(google.archivosEnDrive[3]?.bytes ?? [])
  assert.ok(html.includes(`data:image/jpeg;base64,${enBase64(JPG_FICTICIO)}`))
})

test('si la firma vigente no es la que se subió en esta sesión, descargarDeclaracion pide subirla otra vez', async () => {
  // Revisión de seguridad de H22 (31/12): quien sube cualquier imagen como firma en su sesión
  // no se lleva la firma real que el titular subió después en la suya.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const otra = aceptarLaDeclaracion(contexto)
  contexto.subirDocumento({ sesion: otra, cual: 'firma', contenido: enBase64(JPG_FICTICIO) })
  subirLosDocumentos(contexto)

  const resultado = await contexto.descargarDeclaracion({ sesion: otra })

  assert.deepEqual(comoLoRecibeElNavegador(resultado), {
    descargado: false,
    mensaje: 'Para proteger tu firma, súbela otra vez y luego descarga tu declaración jurada.',
  })
})

test('descargarDeclaracion entrega a la página solo el PDF de la DJ, sin el documento de identidad', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = subirLosDocumentos(contexto)

  const resultado = comoLoRecibeElNavegador(await contexto.descargarDeclaracion({ sesion }))

  // En base64: la página no necesita acceso a Drive.
  const { contenido, ...respuesta } = resultado as { contenido: string }
  assert.deepEqual(respuesta, { descargado: true, mensaje: 'Tu declaración jurada está lista.' })
  // Joel (pregunta 36): el egresado descarga la DJ sola, de una hoja. La carpeta guarda
  // la DJ con el documento.
  const entregado = [...Buffer.from(contenido, 'base64')]
  assert.match(htmlDelPdf(entregado), /Yo, Egresada de Prueba Ficticia Inventada/)
  assert.deepEqual(await hojasDe(sinSigno(entregado)), [{ medida: [595, 842], dibujosTraidos: 0 }])
})
