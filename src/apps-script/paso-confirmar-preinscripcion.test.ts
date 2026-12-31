import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CARA_DEL_DNI, hojasDe, pdfFicticio } from '../test/archivos-ficticios.ts'
import {
  comoLoRecibeElNavegador,
  FILAS_DE_PRUEBA_BD_CALENDARIO,
  FILAS_DE_PRUEBA_BD_EGRESADOS,
  googleEnMemoria,
  htmlDelPdf,
  TITULOS_DE_PREINSCRIPCIONES,
} from '../test/dobles-de-google.ts'
import { AYUDA_PARA_ABRIR_EL_PANEL } from '../test/panel-de-pagos.ts'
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
// Apps Script guarda los bytes con signo (de -128 a 127); pdf-lib los lee sin signo.
const sinSigno = (bytes: readonly number[]) => Uint8Array.from(bytes, (byte) => byte & 0xff)

// Como en la página: entra, confirma sus datos y acepta la DJ. Devuelve el código de sesión.
function aceptarLaDeclaracion(contexto: Contexto, datos = DATOS_CORRECTOS): string {
  const { sesion } = contexto.ingresarALaApp(datos)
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
  const pedirElRecibo = async (sesion: string) =>
    comoLoRecibeElNavegador(await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' }))
  const { sesion: sinDeclaracion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  const sesion = aceptarLaDeclaracion(contexto)

  const respuestas = [await pedirElRecibo(sinDeclaracion), await pedirElRecibo(sesion)]
  subirElDocumentoDeIdentidad(contexto, sesion)
  respuestas.push(await pedirElRecibo(sesion))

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
function completarLosPasos(contexto: Contexto, datos = DATOS_CORRECTOS): string {
  const sesion = aceptarLaDeclaracion(contexto, datos)
  subirElDocumentoDeIdentidad(contexto, sesion)
  subirLaFirma(contexto, sesion)
  return sesion
}

test('confirmarPreinscripcion con boleta confirma la preinscripción y la anota en "Preinscripciones"', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  const respuesta = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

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

// Una empresa ficticia: el RUC empieza con 20, como el de las personas jurídicas.
const FACTURA = {
  comprobante: 'factura',
  ruc: '20000000001',
  razonSocial: 'Empresa Ficticia S.A.C.',
  direccionFiscal: 'Av. Inventada 123, Lima',
}

test('con factura, confirmarPreinscripcion exige RUC de 11 dígitos, razón social y dirección fiscal, y los anota', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  const pedirElRecibo = async (cambios: Record<string, string>) =>
    comoLoRecibeElNavegador(await contexto.confirmarPreinscripcion({ sesion, ...FACTURA, ...cambios }))

  const incompletas = [
    await pedirElRecibo({ ruc: '2000000000' }),
    await pedirElRecibo({ ruc: '2000000000A' }),
    await pedirElRecibo({ razonSocial: '  ' }),
    await pedirElRecibo({ direccionFiscal: '' }),
  ]
  const completa = await pedirElRecibo({ ruc: ' 20000000001 ' })

  assert.deepEqual(incompletas, [
    { confirmado: false, mensaje: 'Escribe el RUC de la empresa: son 11 dígitos.' },
    { confirmado: false, mensaje: 'Escribe el RUC de la empresa: son 11 dígitos.' },
    { confirmado: false, mensaje: 'Escribe la razón social de la empresa.' },
    { confirmado: false, mensaje: 'Escribe la dirección fiscal de la empresa.' },
  ])
  assert.equal((completa as { confirmado: boolean }).confirmado, true)
  assert.deepEqual(google.filasDePreinscripciones, [
    TITULOS_DE_PREINSCRIPCIONES,
    [
      '00000000',
      AHORA_DE_PRUEBA,
      'Factura',
      '20000000001',
      'Empresa Ficticia S.A.C.',
      'Av. Inventada 123, Lima',
    ],
  ])
})

// La razón social y la dirección fiscal van a la hoja que revisa Pagos: un texto que empieza
// con "=", "+", "-" o "@" la hoja lo puede tomar como fórmula.
test('con factura, la razón social y la dirección fiscal deben empezar con una letra o un número', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  const pedirElRecibo = async (cambios: Record<string, string>) =>
    comoLoRecibeElNavegador(await contexto.confirmarPreinscripcion({ sesion, ...FACTURA, ...cambios }))

  const rechazadas = [
    await pedirElRecibo({ razonSocial: '=HYPERLINK("https://example.com","Empresa")' }),
    await pedirElRecibo({ razonSocial: '@Empresa Ficticia' }),
    await pedirElRecibo({ direccionFiscal: '+51 Av. Inventada' }),
    await pedirElRecibo({ direccionFiscal: '-1' }),
  ]
  const conTildeYNumero = [
    await pedirElRecibo({ razonSocial: 'Ñandú Ficticio E.I.R.L.', direccionFiscal: '123 Calle Inventada' }),
  ]

  assert.deepEqual(rechazadas, [
    { confirmado: false, mensaje: 'Escribe la razón social de la empresa: empieza con una letra o un número.' },
    { confirmado: false, mensaje: 'Escribe la razón social de la empresa: empieza con una letra o un número.' },
    { confirmado: false, mensaje: 'Escribe la dirección fiscal de la empresa: empieza con una letra o un número.' },
    { confirmado: false, mensaje: 'Escribe la dirección fiscal de la empresa: empieza con una letra o un número.' },
  ])
  assert.equal((conTildeYNumero[0] as { confirmado: boolean }).confirmado, true)
  assert.equal(google.filasDePreinscripciones.length, 2)
})

test('al confirmar, envía el correo T1 al correo actualizado del egresado, con el nombre del taller como remitente', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS, correoPersonal: 'correo-nuevo@example.com' })
  contexto.aceptarDeclaracion({ sesion, acepto: true })
  subirElDocumentoDeIdentidad(contexto, sesion)
  subirLaFirma(contexto, sesion)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  const correos = google.correosEnviados.filter((correo) => correo.to === 'correo-nuevo@example.com')
  assert.equal(correos.length, 1)
  const [correo] = correos
  assert.equal(correo?.name, 'Taller Trabajo de Investigación – USMP Virtual')
  assert.equal(correo?.subject, 'Confirmamos tu preinscripción al Taller Trabajo de Investigación')
  for (const frase of [
    'Hola, Egresada de Prueba: recibimos tu documentación y tu preinscripción está confirmada.',
    'En un plazo máximo de 1 día hábil te enviaremos a este correo tu recibo de pago por S/ 4,600.',
  ]) {
    assert.ok(correo?.htmlBody.includes(frase), `Falta en el HTML: ${frase}`)
    assert.ok(correo?.body.includes(frase), `Falta en el texto: ${frase}`)
  }
})

test('sin convocatoria vigente, confirmarPreinscripcion no confirma ni anota nada y dice que la inscripción está cerrada', async () => {
  const convocatoriaPasada = [
    'Ficticia pasada',
    new Date('2026-11-02T05:00:00Z'),
    new Date('2026-11-30T05:00:00Z'),
    new Date('2026-12-01T05:00:00Z'),
    new Date('2026-12-07T05:00:00Z'),
  ]
  const calendario = [...FILAS_DE_PRUEBA_BD_CALENDARIO]
  const google = googleEnMemoria(undefined, undefined, calendario)
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  // Entró con las inscripciones abiertas, y se cerraron antes de que confirmara (H21: sin
  // convocatoria vigente ya no se puede entrar).
  calendario.splice(1, calendario.length, convocatoriaPasada)

  const respuesta = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    confirmado: false,
    mensaje:
      'Las inscripciones están cerradas por ahora. Escríbenos por WhatsApp para conocer la próxima convocatoria.',
  })
  assert.deepEqual(google.filasDePreinscripciones, [TITULOS_DE_PREINSCRIPCIONES])
  assert.deepEqual(google.correosEnviados, [])
})

// El correo que recibe el egresado al confirmar su preinscripción.
function correoT1(google: ReturnType<typeof googleEnMemoria>) {
  const correo = google.correosEnviados.find((enviado) => enviado.to === 'egresada@example.com')
  assert.ok(correo, 'No se envió el correo T1.')
  return correo
}

// El logo rojo de USMP Virtual en el Drive de la cuenta dueña (aquí, unos bytes de PNG),
// con signo, como los guarda Apps Script.
const LOGO_FICTICIO = [-119, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('logo ficticio')]

function guardarElLogo(google: ReturnType<typeof googleEnMemoria>): void {
  google.archivosEnDrive.push({
    id: 'id-de-prueba-del-logo',
    carpeta: 'id-de-prueba-de-la-carpeta-de-imagenes',
    nombre: 'logo-usmp-virtual-rojo.png',
    tipo: 'image/png',
    bytes: LOGO_FICTICIO,
  })
  google.propiedades.setProperty('ID_LOGO_CORREO', 'id-de-prueba-del-logo')
}

test('el correo T1 termina con el botón de WhatsApp, "Atentamente," y el logo de USMP Virtual', async () => {
  const google = googleEnMemoria()
  guardarElLogo(google)
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  const correo = correoT1(google)
  const whatsapp = correo.htmlBody.indexOf('href="https://wa.me/51963896895"')
  const atentamente = correo.htmlBody.indexOf('<p>Atentamente,</p>')
  const logo = correo.htmlBody.indexOf('<img src="cid:logo"')
  assert.ok(whatsapp > 0 && whatsapp < atentamente && atentamente < logo, correo.htmlBody)
  assert.ok(correo.htmlBody.trimEnd().endsWith('</p>'), correo.htmlBody)
  assert.deepEqual(correo.inlineImages?.logo?.getBytes(), LOGO_FICTICIO)
  assert.ok(correo.body.includes('WhatsApp: https://wa.me/51963896895'), correo.body)
  assert.ok(
    correo.body.endsWith('Atentamente,\nTaller Trabajo de Investigación – USMP Virtual'),
    correo.body,
  )
})

// H22 (Joel, 31/12): así el egresado tiene su DJ aunque haya olvidado descargarla.
test('al confirmar, el correo T1 lleva la DJ en PDF como declaracion-jurada.pdf, sin el documento de identidad, y lo dice', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  const correo = correoT1(google)
  const adjuntos = correo.attachments ?? []
  assert.deepEqual(
    Array.from(adjuntos, (adjunto) => adjunto.getName()),
    ['declaracion-jurada.pdf'],
  )
  const bytes = adjuntos[0]?.getBytes() ?? []
  assert.match(htmlDelPdf(bytes), /Yo, Egresada de Prueba Ficticia Inventada/)
  // Solo la DJ: la imagen del documento de identidad se queda en la carpeta privada.
  assert.equal((await hojasDe(sinSigno(bytes))).length, 1)
  assert.ok(
    correo.body.includes('Te adjuntamos en PDF la declaración jurada que aceptaste en la app.'),
    correo.body,
  )
})

test('si la firma no se subió en esta sesión, el correo T1 sale sin la DJ y sin la oración que la anuncia', async () => {
  // Pregunta 34: quien entra con el documento y la fecha de nacimiento de otro, y cambia el
  // correo, no recibe la firma ni los datos completos de esa persona.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  completarLosPasos(contexto)
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion, ...SIN_CAMBIOS, correoPersonal: 'otra-persona@example.com' })
  contexto.aceptarDeclaracion({ sesion, acepto: true })

  const respuesta = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { confirmado: boolean }).confirmado, true)
  const correo = google.correosEnviados.find((enviado) => enviado.to === 'otra-persona@example.com')
  assert.ok(correo, 'No se envió el correo T1.')
  assert.equal(correo.attachments, undefined)
  assert.ok(!correo.body.includes('Te adjuntamos en PDF'), correo.body)
})

test('si la firma vigente no es la que se subió en esta sesión, el correo T1 sale sin la DJ', async () => {
  // Revisión de seguridad (31/12): alguien entra con el documento y la fecha de nacimiento de
  // otro, cambia el correo y sube cualquier imagen como firma; después, en su propia sesión,
  // el titular sube su firma real. Quien confirma primero no recibe la firma real.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const { sesion: otra } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  contexto.confirmarDatos({ sesion: otra, ...SIN_CAMBIOS, correoPersonal: 'otra-persona@example.com' })
  contexto.aceptarDeclaracion({ sesion: otra, acepto: true })
  subirLaFirma(contexto, otra)
  completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion: otra, comprobante: 'boleta' })

  const correo = google.correosEnviados.find((enviado) => enviado.to === 'otra-persona@example.com')
  assert.ok(correo, 'No se envió el correo T1.')
  assert.equal(correo.attachments, undefined)
})

test('sin la propiedad ID_LOGO_CORREO, el correo T1 sale sin logo y lo registra', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  const correo = correoT1(google)
  assert.ok(correo.htmlBody.trimEnd().endsWith('<p>Atentamente,</p>'), correo.htmlBody)
  assert.ok(!correo.htmlBody.includes('cid:'), correo.htmlBody)
  assert.equal(correo.inlineImages, undefined)
  assert.ok(
    correo.body.endsWith('Atentamente,\nTaller Trabajo de Investigación – USMP Virtual'),
    correo.body,
  )
  // Uno por la DJ que se guarda al confirmar (H16: lleva el logo) y uno por cada correo: el
  // T1 y el aviso a Pagos.
  assert.deepEqual(google.avisos, [
    'Falta la propiedad del script ID_LOGO_CORREO: la DJ salió sin el logo.',
    'Falta la propiedad del script ID_LOGO_CORREO: el correo salió sin el logo.',
    'Falta la propiedad del script ID_LOGO_CORREO: el correo salió sin el logo.',
  ])
})

test('si el logo no se puede leer de Drive, el correo sale sin logo y lo registra', async () => {
  // Por ejemplo, alguien borró el logo del Drive de la cuenta dueña.
  const google = googleEnMemoria()
  google.propiedades.setProperty('ID_LOGO_CORREO', 'id-de-un-logo-que-ya-no-esta')
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  const correo = correoT1(google)
  assert.ok(correo.htmlBody.trimEnd().endsWith('<p>Atentamente,</p>'), correo.htmlBody)
  assert.equal(correo.inlineImages, undefined)
  assert.equal(google.correosEnviados.length, 2)
  // La DJ que se guarda al confirmar (H16) también sale sin el logo.
  assert.deepEqual(google.errores, [
    'No se pudo leer el logo de la propiedad ID_LOGO_CORREO: la DJ salió sin el logo. Error: No se encontró el archivo.',
    'No se pudo leer el logo de la propiedad ID_LOGO_CORREO: el correo salió sin el logo. Error: No se encontró el archivo.',
    'No se pudo leer el logo de la propiedad ID_LOGO_CORREO: el correo salió sin el logo. Error: No se encontró el archivo.',
  ])
})

test('avisa a Pagos que hay un recibo por emitir, con el nombre y el comprobante, sin el número de documento', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, ...FACTURA })

  const avisos = google.correosEnviados.filter((correo) => correo.to === 'pagos@example.com')
  assert.equal(avisos.length, 1)
  const [aviso] = avisos
  assert.equal(aviso?.subject, 'Recibo por emitir: Egresada de Prueba Ficticia Inventada')
  for (const frase of [
    'Egresada de Prueba Ficticia Inventada confirmó su preinscripción al Taller Trabajo de Investigación',
    'Comprobante: factura.',
  ]) {
    assert.ok(aviso?.htmlBody.includes(frase), `Falta en el HTML: ${frase}`)
    assert.ok(aviso?.body.includes(frase), `Falta en el texto: ${frase}`)
  }
  for (const texto of [aviso?.subject, aviso?.htmlBody, aviso?.body]) {
    assert.ok(!texto?.includes('00000000'), 'El aviso a Pagos lleva el número de documento.')
  }
})

test('el aviso "Recibo por emitir" lleva el botón "Abrir el panel de pagos", con la dirección de URL_DEL_PANEL_DE_PAGOS', async () => {
  // Joel (24/12, punto 1): todos los correos a Pagos llevan el botón directo al panel.
  const google = googleEnMemoria()
  google.propiedades.setProperty('URL_DEL_PANEL_DE_PAGOS', 'https://example.com/exec?vista=pagos')
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  const aviso = google.correosEnviados.find((correo) => correo.to === 'pagos@example.com')
  assert.match(aviso?.htmlBody ?? '', /<a href="https:\/\/example\.com\/exec\?vista=pagos"[^>]*>Abrir el panel de pagos<\/a>/)
  assert.ok(aviso?.body.includes('Abrir el panel de pagos: https://example.com/exec?vista=pagos'), aviso?.body)
})

test('el aviso "Recibo por emitir" dice cómo abrir el panel si no abre por tener varias cuentas de Google', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  const aviso = google.correosEnviados.find((correo) => correo.to === 'pagos@example.com')
  // La pantalla de error es de Google (Joel, 31/12): la ayuda solo puede ir aquí.
  assert.ok(aviso?.htmlBody.includes(`<p>${AYUDA_PARA_ABRIR_EL_PANEL}</p>`), aviso?.htmlBody)
  assert.ok(aviso?.body.includes(AYUDA_PARA_ABRIR_EL_PANEL), aviso?.body)
})

test('confirmar dos veces no repite la fila ni los correos', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  const primera = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })
  const segunda = await contexto.confirmarPreinscripcion({ sesion, ...FACTURA })

  assert.deepEqual(comoLoRecibeElNavegador(segunda), comoLoRecibeElNavegador(primera))
  assert.deepEqual(google.filasDePreinscripciones, [
    TITULOS_DE_PREINSCRIPCIONES,
    ['00000000', AHORA_DE_PRUEBA, 'Boleta', '', '', ''],
  ])
  assert.deepEqual(
    google.correosEnviados.map((correo) => correo.to),
    ['egresada@example.com', 'pagos@example.com'],
  )
})

test('revisa si ya está preinscrito y lo anota con el candado del script puesto, y envía los correos después', async () => {
  // Dos clics a la vez verían los dos que aún no hay fila, y la anotarían dos veces.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  const pasos: string[] = []
  const { candado, filasDePreinscripciones, filasDeDocumentosSubidos, correosEnviados } = google
  const { waitLock, releaseLock } = candado
  candado.waitLock = (espera: number) => {
    pasos.push('tomar el candado')
    waitLock(espera)
  }
  candado.releaseLock = () => {
    pasos.push('soltar el candado')
    releaseLock()
  }
  filasDePreinscripciones.push = (...filas: unknown[][]) => {
    pasos.push('anotar la fila')
    return Array.prototype.push.apply(filasDePreinscripciones, filas)
  }
  filasDeDocumentosSubidos.push = (...filas: unknown[][]) => {
    pasos.push('anotar el PDF único')
    return Array.prototype.push.apply(filasDeDocumentosSubidos, filas)
  }
  correosEnviados.push = (...correos) => {
    pasos.push('enviar un correo')
    return Array.prototype.push.apply(correosEnviados, correos)
  }
  google.lecturasDeLaHojaConCandado.length = 0

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  // El PDF único se guarda antes, con su propio candado (H6).
  assert.deepEqual(pasos, [
    'tomar el candado',
    'anotar el PDF único',
    'soltar el candado',
    'tomar el candado',
    'anotar la fila',
    'soltar el candado',
    'enviar un correo',
    'enviar un correo',
  ])
  assert.ok(
    google.lecturasDeLaHojaConCandado.includes('leer Preinscripciones'),
    'revisa si ya está preinscrito con el candado tomado',
  )
})

test('al confirmar, guarda en la carpeta privada el PDF único (DJ y documento), aunque no haya descargado su DJ', async () => {
  // Joel (14/12): la USMP necesita la DJ firmada de cada preinscrito, la descargue o no.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  const guardado = google.archivosEnDrive[2]
  assert.match(guardado?.nombre ?? '', /^declaracion-jurada-.+\.pdf$/)
  assert.match(htmlDelPdf(guardado?.bytes ?? []), /Yo, Egresada de Prueba Ficticia Inventada/)
  assert.equal((await hojasDe(sinSigno(guardado?.bytes ?? []))).length, 2)
  assert.deepEqual(google.filasDeDocumentosSubidos.at(-1), [
    '00000000',
    'Declaración jurada',
    guardado?.id,
    AHORA_DE_PRUEBA,
  ])
})

test('si la firma cambia mientras se arma el PDF único, no confirma y pide volver a pulsar el botón', async () => {
  // Otra pestaña sube una firma nueva justo después de guardar el PDF único: el PDF quedó
  // con la firma anterior, y la USMP guardaría una DJ con una firma que ya no vale.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  const { filasDeDocumentosSubidos } = google
  filasDeDocumentosSubidos.push = (...filas: unknown[][]) => {
    const conLaFirmaNueva = filas.some((fila) => fila[1] === 'Declaración jurada')
      ? [...filas, ['00000000', 'Firma', 'id-de-una-firma-nueva', AHORA_DE_PRUEBA]]
      : filas
    return Array.prototype.push.apply(filasDeDocumentosSubidos, conLaFirmaNueva)
  }

  const respuesta = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    confirmado: false,
    mensaje:
      'Tu documento de identidad o tu firma cambiaron mientras confirmábamos. Vuelve a pulsar ' +
      '"Documentación lista, emitir recibo".',
  })
  assert.equal(google.filasDePreinscripciones.length, 1)
  assert.equal(google.correosEnviados.length, 0)
})

test('si llegó al tope de 10 archivos en 24 horas, no confirma ni avisa y le pide volver mañana', async () => {
  // Sin el PDF único, la USMP no tendría su DJ firmada.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  for (let vez = 0; vez < 8; vez++) subirLaFirma(contexto, sesion)

  const respuesta = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    confirmado: false,
    mensaje:
      'Hoy ya no podemos registrar tu preinscripción: llegaste al límite de 10 archivos en 24 horas. ' +
      'Vuelve a intentarlo mañana o escríbenos por WhatsApp.',
  })
  assert.equal(google.archivosEnDrive.length, 10)
  assert.deepEqual(google.filasDePreinscripciones, [TITULOS_DE_PREINSCRIPCIONES])
  assert.deepEqual(google.correosEnviados, [])
})

test('después de confirmar la preinscripción, ya no deja reemplazar el documento de identidad ni la firma', async () => {
  // Pagos emite el recibo y la carpeta guarda la DJ con lo que el egresado subió (H6).
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })
  const archivosAlConfirmar = google.archivosEnDrive.length

  const respuestas = [
    contexto.subirDocumento({ sesion, cual: 'documentoDeIdentidad', contenido: enBase64(PDF_FICTICIO) }),
    contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) }),
  ]

  const yaConfirmada = {
    subido: false,
    mensaje:
      'Tu preinscripción ya está confirmada: ya no puedes cambiar tu documento de identidad ni tu firma.',
  }
  assert.deepEqual(comoLoRecibeElNavegador(respuestas), [yaConfirmada, yaConfirmada])
  assert.equal(google.archivosEnDrive.length, archivosAlConfirmar)
  assert.deepEqual(google.archivosEnLaPapelera, [])
})

test('subirDocumento revisa con el candado puesto que no esté preinscrito', async () => {
  // Otra pestaña confirma la preinscripción mientras esta sube una firma nueva: la firma
  // no debe cambiar después de que la DJ firmada quedó en la carpeta.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  const archivosAntes = google.archivosEnDrive.length
  const { candado, filasDePreinscripciones } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDePreinscripciones.push(['00000000', AHORA_DE_PRUEBA, 'Boleta', '', '', ''])
    waitLock(espera)
  }

  const respuesta = contexto.subirDocumento({ sesion, cual: 'firma', contenido: enBase64(PNG_FICTICIO) })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje:
      'Tu preinscripción ya está confirmada: ya no puedes cambiar tu documento de identidad ni tu firma.',
  })
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.deepEqual(google.archivosEnLaPapelera, [])
})

test('ya preinscrito, descargarDeclaracion entrega la DJ sin reemplazar el PDF único guardado al confirmar', async () => {
  // La carpeta guarda la DJ que se firmó al confirmar: después ya no cambia.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })
  const archivosAlConfirmar = google.archivosEnDrive.length
  const filasAlConfirmar = google.filasDeDocumentosSubidos.length

  const respuesta = comoLoRecibeElNavegador(await contexto.descargarDeclaracion({ sesion })) as {
    descargado: boolean
    contenido: string
  }

  assert.equal(respuesta.descargado, true)
  assert.ok(respuesta.contenido.length > 0, 'entrega la DJ')
  assert.equal(google.archivosEnDrive.length, archivosAlConfirmar)
  assert.equal(google.filasDeDocumentosSubidos.length, filasAlConfirmar)
  assert.deepEqual(google.archivosEnLaPapelera, [])
})

test('al volver a entrar, ingresarALaApp dice que la preinscripción está confirmada', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  await contexto.confirmarPreinscripcion({ sesion: completarLosPasos(contexto), comprobante: 'boleta' })

  const respuesta = comoLoRecibeElNavegador(contexto.ingresarALaApp(DATOS_CORRECTOS)) as Record<
    string,
    unknown
  >

  assert.equal(respuesta.preinscrito, true)
  assert.equal(
    respuesta.mensaje,
    'Bienvenido(a), Egresada de Prueba. Tu preinscripción está confirmada: pronto recibirás tu recibo de pago.',
  )
  // Puede actualizar su correo y su celular (Joel, 19/12, P6).
  assert.equal(typeof respuesta.sesion, 'string')
  assert.ok(respuesta.datos)
})

test('un egresado con carné con ceros a la izquierda confirma su preinscripción y, al volver a entrar, la ve confirmada', async () => {
  // Prueba completa (24/12): appendRow guardó el documento 00000001 como el número 1. Un
  // carné 001234567 quedaría 1234567, se leería como 01234567 y no se encontrarían sus pasos.
  const carne = { documento: '001234567', fechaNacimiento: DATOS_CORRECTOS.fechaNacimiento }
  const [titulos = [], egresada = []] = FILAS_DE_PRUEBA_BD_EGRESADOS
  const google = googleEnMemoria([titulos, [carne.documento, ...egresada.slice(1)]])
  const contexto = await cargarPaquete(google.globales)

  const confirmacion = await contexto.confirmarPreinscripcion({
    sesion: completarLosPasos(contexto, carne),
    comprobante: 'boleta',
  })
  const reingreso = comoLoRecibeElNavegador(contexto.ingresarALaApp(carne)) as Record<string, unknown>

  assert.equal((comoLoRecibeElNavegador(confirmacion) as Record<string, unknown>).confirmado, true)
  assert.equal(reingreso.preinscrito, true)
})

test('ya preinscrito, confirmarDatos guarda el correo y el celular nuevos, pero no cambia los nombres', async () => {
  // Joel (19/12, P6): sus nombres ya están en la DJ y en el recibo.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  await contexto.confirmarPreinscripcion({ sesion: completarLosPasos(contexto), comprobante: 'boleta' })
  const { sesion } = contexto.ingresarALaApp(DATOS_CORRECTOS)
  const filasAntes = google.filasDeDatosActualizados.length

  const respuesta = contexto.confirmarDatos({
    sesion,
    nombres: 'Otra Persona',
    apellidoPaterno: 'Cambiada',
    apellidoMaterno: 'También',
    correoPersonal: 'correo-nuevo@example.com',
    celular: '911111111',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    confirmado: true,
    preinscrito: true,
    mensaje: 'Gracias. Guardamos tu correo y tu celular.',
  })
  assert.deepEqual(google.filasDeDatosActualizados.slice(filasAntes), [
    ['00000000', AHORA_DE_PRUEBA, '', '', '', 'correo-nuevo@example.com', '911111111'],
  ])
})

test('confirmarPreinscripcion rechaza datos que no son del tipo esperado', async () => {
  // Lo que llega del navegador puede venir manipulado.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)
  const pedirElRecibo = async (datos: unknown) =>
    comoLoRecibeElNavegador(await contexto.confirmarPreinscripcion(datos))

  const sinSesionValida = [
    null,
    'sesion-ficticia-1',
    {},
    { sesion: 1, comprobante: 'boleta' },
    { sesion: 'x'.repeat(101), comprobante: 'boleta' },
  ]
  const conComprobanteInvalido = [
    { sesion, comprobante: 'recibo' },
    { sesion, comprobante: 1 },
    { sesion, ...FACTURA, ruc: 20000000001 },
    { sesion, ...FACTURA, razonSocial: 'x'.repeat(151) },
    { sesion, ...FACTURA, direccionFiscal: ['Av. Inventada 123'] },
  ]

  for (const datos of sinSesionValida) {
    assert.deepEqual(await pedirElRecibo(datos), {
      confirmado: false,
      sesionVencida: true,
      mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
    })
  }
  for (const datos of conComprobanteInvalido) {
    assert.deepEqual(await pedirElRecibo(datos), {
      confirmado: false,
      mensaje:
        'Revisa tu comprobante: elige boleta o factura y, con factura, escribe el RUC, la razón ' +
        'social y la dirección fiscal (hasta 150 caracteres cada uno).',
    })
  }
  assert.deepEqual(google.filasDePreinscripciones, [TITULOS_DE_PREINSCRIPCIONES])
  assert.deepEqual(google.correosEnviados, [])
})

test('ante un error inesperado, confirmarPreinscripcion registra el contexto sin datos personales y muestra un mensaje genérico', async () => {
  const google = googleEnMemoria()
  const sinConversiones = {
    createHtmlOutput() {
      throw new Error('Se superó la cuota diaria de conversiones.')
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, HtmlService: sinConversiones })
  const sesion = completarLosPasos(contexto)

  const respuesta = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    confirmado: false,
    mensaje:
      'Tuvimos un problema al confirmar tu preinscripción. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.',
  })
  assert.deepEqual(google.errores, [
    'No se pudo confirmar una preinscripción. Error: Se superó la cuota diaria de conversiones.',
  ])
  assert.deepEqual(google.filasDePreinscripciones, [TITULOS_DE_PREINSCRIPCIONES])
  assert.deepEqual(google.correosEnviados, [])
})

test('si no se puede preparar la DJ que va en T1, confirma y envía los correos, T1 sin la DJ, y lo registra', async () => {
  // Revisión de seguridad de H22 (31/12): como con cualquier correo, una falla no deja la
  // preinscripción anotada sin aviso a Pagos ni T1.
  const google = googleEnMemoria()
  const newBlob = google.globales.Utilities.newBlob
  const utilidades = {
    ...google.globales.Utilities,
    newBlob: (bytes: number[], tipo: string, nombre: string) => {
      if (nombre === 'declaracion-jurada.pdf') throw new Error('Falla ficticia al armar el adjunto.')
      return newBlob(bytes, tipo, nombre)
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, Utilities: utilidades })
  const sesion = completarLosPasos(contexto)

  const respuesta = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { confirmado: boolean }).confirmado, true)
  assert.equal(google.filasDePreinscripciones.length, 2)
  const t1 = correoT1(google)
  assert.equal(t1.attachments, undefined)
  assert.ok(!t1.body.includes('Te adjuntamos en PDF'), t1.body)
  assert.equal(google.correosEnviados.length, 2, 'T1 y el aviso a Pagos')
  assert.deepEqual(google.errores, [
    'No se pudo preparar la DJ para el correo T1; sale sin ella. Error: Falla ficticia al armar el adjunto.',
  ])
})

test('si falla el envío de un correo, la preinscripción queda confirmada y el error se registra sin datos personales', async () => {
  // La fila ya está anotada: Pagos la ve en su panel (H9) aunque no le llegue el aviso.
  const google = googleEnMemoria()
  const sinCuota = {
    sendEmail() {
      throw new Error('Se superó la cuota diaria de correos.')
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, MailApp: sinCuota })
  const sesion = completarLosPasos(contexto)

  const respuesta = await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { confirmado: boolean }).confirmado, true)
  assert.equal(google.filasDePreinscripciones.length, 2)
  assert.deepEqual(google.errores, [
    'No se pudo enviar el correo de confirmación al egresado. Error: Se superó la cuota diaria de correos.',
    'No se pudo enviar el aviso a Pagos. Error: Se superó la cuota diaria de correos.',
  ])
})

test('si un correo falla por la dirección, el registro no guarda la dirección', async () => {
  // MailApp pone la dirección en el mensaje de error, y el registro no lleva datos personales.
  const google = googleEnMemoria()
  const direccionRechazada = {
    sendEmail(correo: { to: string }) {
      throw new Error(`Invalid email: ${correo.to}`)
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, MailApp: direccionRechazada })
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  assert.deepEqual(google.errores, [
    'No se pudo enviar el correo de confirmación al egresado. Error: Invalid email: [correo]',
    'No se pudo enviar el aviso a Pagos. Error: Invalid email: [correo]',
  ])
})

test('el correo T1 dice hasta qué día puede pagar y subir su comprobante, según la convocatoria vigente', async () => {
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)
  const sesion = completarLosPasos(contexto)

  await contexto.confirmarPreinscripcion({ sesion, comprobante: 'boleta' })

  // AHORA_DE_PRUEBA es el 21/12/2026: rige el piloto, que cierra el 03/02/2027.
  const frase = 'Tienes hasta el miércoles 3 de febrero de 2027 para pagar y subir tu comprobante en la app.'
  const correo = correoT1(google)
  assert.ok(correo.htmlBody.includes(frase), `Falta en el HTML: ${frase}`)
  assert.ok(correo.body.includes(frase), `Falta en el texto: ${frase}`)
})
