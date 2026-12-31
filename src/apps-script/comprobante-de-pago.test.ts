// H10: el egresado con recibo sube la captura de su pago desde la app, y Pagos la valida.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comoLoRecibeElNavegador } from '../test/dobles-de-google.ts'
import {
  AYUDA_PARA_ABRIR_EL_PANEL,
  googleConTresPreinscritos,
  PDF_DEL_RECIBO,
} from '../test/panel-de-pagos.ts'
import { AHORA_DE_PRUEBA, cargarPaquete } from '../test/paquete.ts'

// La dirección del panel de pagos, para el botón del aviso a Pagos.
const URL_DEL_PANEL = 'https://example.com/exec?vista=pagos'

// La egresada de prueba (00000000) ya tiene su recibo; 00000001 y 00000002, no.
function googleConUnRecibo() {
  const google = googleConTresPreinscritos()
  google.propiedades.setProperty('URL_DEL_PANEL_DE_PAGOS', URL_DEL_PANEL)
  google.filasDeRecibos.push([
    '00000000',
    'B001-0000001',
    'id-de-un-recibo-ficticio',
    new Date('2026-12-21T17:00:00Z'),
    'pagos@example.com',
  ])
  return google
}

// Los tres egresados ficticios nacieron el mismo día.
const FECHA_DE_NACIMIENTO = '15/03/1990'
// La captura ficticia del pago, como la sube la página: en base64.
const BYTES_DEL_PAGO = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('pago ficticio')]
const CAPTURA_DEL_PAGO = Buffer.from(BYTES_DEL_PAGO).toString('base64')

test('al entrar, quien ya tiene recibo recibe la opción de subir su comprobante, y quien no tiene recibo no', async () => {
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)

  const conRecibo = comoLoRecibeElNavegador(
    contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO }),
  ) as Record<string, unknown>
  const sinRecibo = comoLoRecibeElNavegador(
    contexto.ingresarALaApp({ documento: '00000001', fechaNacimiento: FECHA_DE_NACIMIENTO }),
  ) as Record<string, unknown>

  assert.equal(conRecibo.puedeSubirComprobanteDePago, true)
  assert.equal(
    conRecibo.mensaje,
    'Bienvenido(a), Egresada de Prueba. Ya tienes tu recibo de pago: cuando pagues, sube aquí ' +
      'la captura de tu pago.',
  )
  assert.equal(sinRecibo.puedeSubirComprobanteDePago, undefined)
  assert.equal(
    sinRecibo.mensaje,
    'Bienvenido(a), Egresado Uno. Tu preinscripción está confirmada: pronto recibirás tu recibo ' +
      'de pago.',
  )
})

test('subirComprobanteDePago pide una sesión vigente', async () => {
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.subirComprobanteDePago({
    sesion: 'sesion-inventada',
    contenido: CAPTURA_DEL_PAGO,
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    sesionVencida: true,
    mensaje: 'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.',
  })
  assert.equal(google.archivosEnDrive.length, archivosAntes)
})

test('sin recibo no deja subir el comprobante', async () => {
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000001', fechaNacimiento: FECHA_DE_NACIMIENTO })
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje: 'Todavía no tienes tu recibo de pago: cuando te llegue, paga y sube aquí la captura.',
  })
  assert.equal(google.archivosEnDrive.length, archivosAntes)
})

test('rechaza el comprobante en PDF o en otro formato', async () => {
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })
  const archivosAntes = google.archivosEnDrive.length
  const PDF = Buffer.from('%PDF-1.7\npago ficticio').toString('base64')
  const GIF = Buffer.from('GIF89a pago ficticio').toString('base64')

  const respuestas = [PDF, GIF].map((contenido) =>
    comoLoRecibeElNavegador(contexto.subirComprobanteDePago({ sesion, contenido })),
  )

  const rechazo = {
    subido: false,
    mensaje: 'La captura de tu pago debe ser una imagen PNG o JPG. Elige otro archivo.',
  }
  assert.deepEqual(respuestas, [rechazo, rechazo])
  assert.equal(google.archivosEnDrive.length, archivosAntes)
})

test('guarda el comprobante en la carpeta privada, lo anota con el número de recibo y responde que Pagos lo valida en un día hábil', async () => {
  // Joel (19/12, P20): Pagos lo valida en un plazo máximo de 1 día hábil.
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: true,
    mensaje:
      'Recibimos la captura de tu pago. Pagos la valida en un plazo máximo de 1 día hábil y te ' +
      'avisamos por correo.',
  })
  const comprobante = google.archivosEnDrive.at(-1)
  assert.equal(comprobante?.carpeta, 'id-de-prueba-de-la-carpeta-de-documentos')
  assert.equal(comprobante?.tipo, 'image/png')
  assert.deepEqual(comprobante?.bytes.map((byte) => byte & 0xff), BYTES_DEL_PAGO)
  // Sin el documento ni el nombre del egresado: la pestaña "Comprobantes de pago" los une.
  assert.match(comprobante?.nombre ?? '', /^comprobante-sesion-ficticia-\d+\.png$/)
  assert.deepEqual(google.filasDeComprobantesDePago.slice(1), [
    ['00000000', 'B001-0000001', comprobante?.id, AHORA_DE_PRUEBA],
  ])
})

test('avisa a Pagos con el nombre, el número de recibo y el botón al panel, sin el número de documento', async () => {
  // Joel (19/12, P3): el asistente de pagos recibe un aviso al momento.
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })

  contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.equal(google.correosEnviados.length, 1)
  const [aviso] = google.correosEnviados
  assert.equal(aviso?.to, 'pagos@example.com')
  assert.equal(aviso?.subject, 'Comprobante por validar: Egresada de Prueba Ficticia Inventada')
  const frase =
    'Egresada de Prueba Ficticia Inventada subió la captura del pago de su recibo B001-0000001. ' +
    'Valídala en el panel de pagos en un plazo máximo de 1 día hábil.'
  assert.ok(aviso?.htmlBody.includes(frase), aviso?.htmlBody)
  assert.ok(aviso?.body.includes(frase), aviso?.body)
  assert.ok(aviso?.htmlBody.includes(`href="${URL_DEL_PANEL}"`), aviso?.htmlBody)
  assert.ok(aviso?.htmlBody.includes('Abrir el panel de pagos'), aviso?.htmlBody)
  assert.ok(aviso?.body.includes(`Abrir el panel de pagos: ${URL_DEL_PANEL}`), aviso?.body)
  assert.ok(aviso?.htmlBody.includes(`<p>${AYUDA_PARA_ABRIR_EL_PANEL}</p>`), aviso?.htmlBody)
  assert.ok(aviso?.body.includes(AYUDA_PARA_ABRIR_EL_PANEL), aviso?.body)
  for (const texto of [aviso?.subject, aviso?.htmlBody, aviso?.body]) {
    assert.ok(!texto?.includes('00000000'), 'El aviso a Pagos lleva el número de documento.')
  }
})

test('si el aviso a Pagos no sale, el comprobante queda subido y el error se registra sin datos personales', async () => {
  // Pagos igual lo ve en el panel (H11): el egresado no tiene que volver a subirlo.
  const google = googleConUnRecibo()
  const direccionRechazada = {
    sendEmail(correo: { to: string }) {
      throw new Error(`Invalid email: ${correo.to}`)
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, MailApp: direccionRechazada })
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { subido: boolean }).subido, true)
  assert.equal(google.filasDeComprobantesDePago.length, 2)
  assert.deepEqual(google.archivosEnLaPapelera, [])
  assert.deepEqual(google.errores, [
    'No se pudo enviar el aviso a Pagos del comprobante. Error: Invalid email: [correo]',
  ])
})

test('al volver a entrar con el comprobante en revisión, lo dice y no ofrece subir otro', async () => {
  const google = googleConUnRecibo()
  google.filasDeComprobantesDePago.push([
    '00000000',
    'B001-0000001',
    'id-de-un-comprobante-ficticio',
    new Date('2026-12-21T18:00:00Z'),
  ])
  const contexto = await cargarPaquete(google.globales)

  const respuesta = comoLoRecibeElNavegador(
    contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO }),
  ) as Record<string, unknown>

  assert.equal(respuesta.puedeSubirComprobanteDePago, undefined)
  assert.equal(respuesta.preinscrito, true)
  assert.equal(
    respuesta.mensaje,
    'Bienvenido(a), Egresada de Prueba. Tu comprobante de pago está en revisión: Pagos lo ' +
      'valida en un plazo máximo de 1 día hábil y te avisamos por correo.',
  )
})

test('no acepta un segundo comprobante mientras el primero está en revisión, aunque lleguen a la vez', async () => {
  // Dos pestañas a la vez leerían las dos "sin comprobante". Aquí la otra sube el suyo
  // mientras esta espera el candado.
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })
  const { candado, filasDeComprobantesDePago } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeComprobantesDePago.push(['00000000', 'B001-0000001', 'id-ficticio-1', AHORA_DE_PRUEBA])
    waitLock(espera)
  }
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje:
      'Ya recibimos la captura de tu pago y está en revisión. Si te equivocaste de captura, ' +
      'escríbenos por WhatsApp.',
  })
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.equal(filasDeComprobantesDePago.length, 2)
  assert.equal(google.correosEnviados.length, 0)
  assert.equal(candado.tomado, false, 'suelta el candado al terminar')
})

test('si a la pestaña "Comprobantes de pago" le falta una columna, no guarda la captura ni avisa a Pagos', async () => {
  // La pestaña se crea a mano: un título mal escrito no debe dejar en la carpeta una captura
  // sin su fila.
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })
  google.filasDeComprobantesDePago[0] = ['ID', 'Número de recibo', 'ID del archivo', 'Fecha de subída']
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  // El egresado ve el mensaje de error de siempre; el registro dice qué columna falta.
  assert.equal((comoLoRecibeElNavegador(respuesta) as { subido: boolean }).subido, false)
  assert.match(
    google.errores.join('\n'),
    /A la pestaña Comprobantes de pago le falta la columna "Fecha de subida"/,
  )
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.equal(google.correosEnviados.length, 0)
})

test('el panel lista aparte a quien tiene su comprobante en revisión, sin ofrecer reemplazar su recibo', async () => {
  // Joel (19/12, P13): con el comprobante subido, el recibo ya no se reemplaza.
  const google = googleConUnRecibo()
  google.filasDeRecibos.push([
    '00000002',
    'B001-0000002',
    'id-de-otro-recibo-ficticio',
    new Date('2026-12-21T18:00:00Z'),
    'pagos@example.com',
  ])
  google.filasDeComprobantesDePago.push([
    '00000000',
    'B001-0000001',
    'id-de-un-comprobante-ficticio',
    new Date('2026-12-21T19:00:00Z'),
  ])
  const contexto = await cargarPaquete(google.globales)

  const { conRecibo, enRevision } = contexto.abrirPanelDePagos()

  const documentos = (lista: unknown) =>
    (comoLoRecibeElNavegador(lista) as { documento: string }[]).map(({ documento }) => documento)
  assert.deepEqual(documentos(conRecibo), ['00000002'])
  assert.deepEqual(comoLoRecibeElNavegador(enRevision), [
    {
      documento: '00000000',
      nombre: 'Egresada de Prueba Ficticia Inventada',
      preinscritoEl: '21 de diciembre de 2026',
      comprobante: { tipo: 'boleta' },
      numeroDeRecibo: 'B001-0000001',
      // H11: Pagos revisa las capturas en el orden en que llegaron, y marca la que vio.
      subidoEl: '21 de diciembre de 2026',
      idDelArchivo: 'id-de-un-comprobante-ficticio',
    },
  ])
})

test('subirRecibo no reemplaza el recibo de quien ya subió su comprobante', async () => {
  // El panel ya no lo ofrece, pero otro asistente pudo tenerlo abierto desde antes. Aquí el
  // egresado sube su comprobante mientras el asistente espera el candado.
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { candado, filasDeComprobantesDePago } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeComprobantesDePago.push(['00000000', 'B001-0000001', 'id-ficticio-1', AHORA_DE_PRUEBA])
    waitLock(espera)
  }
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000002',
    contenido: PDF_DEL_RECIBO,
    reciboVigente: 'B001-0000001',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje:
      'Ese egresado ya subió su comprobante de pago: su recibo ya no se reemplaza. Vuelve a ' +
      'cargar la página: aparece en "Comprobante en revisión".',
  })
  assert.equal(google.filasDeRecibos.length, 2)
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.equal(google.correosEnviados.length, 0)
})

test('anota el comprobante con el número del recibo vigente al tomar el candado', async () => {
  // Pagos reemplaza el recibo mientras el egresado sube su captura: la fila y el aviso llevan
  // el nuevo, el mismo que ve el panel.
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })
  const { candado, filasDeRecibos } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeRecibos.push(['00000000', 'B001-0000002', 'id-ficticio-2', AHORA_DE_PRUEBA, 'pagos@example.com'])
    waitLock(espera)
  }

  contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.equal(google.filasDeComprobantesDePago[1]?.[1], 'B001-0000002')
  assert.ok(google.correosEnviados[0]?.body.includes('recibo B001-0000002'), google.correosEnviados[0]?.body)
})

test('sube el comprobante con un código de sesión del largo real (36 caracteres)', async () => {
  // Utilities.getUuid entrega códigos como este; el doble de las pruebas, unos más cortos.
  const google = googleConUnRecibo()
  let siguiente = 0
  const getUuid = () => `00000000-0000-4000-8000-${String(++siguiente).padStart(12, '0')}`
  const contexto = await cargarPaquete({
    ...google.globales,
    Utilities: { ...google.globales.Utilities, getUuid },
  })
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.equal(String(sesion).length, 36)
  assert.equal((comoLoRecibeElNavegador(respuesta) as { subido: boolean }).subido, true)
})

test('si algo falla en el servidor, responde un mensaje amable y registra el error sin datos personales', async () => {
  // Por ejemplo, el candado no se libera a tiempo. La página mostraría "revisa tu conexión".
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })
  google.candado.waitLock = () => {
    throw new Error('Lock timeout: another process was holding the lock for too long.')
  }

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje:
      'Tuvimos un problema al guardar tu archivo. Inténtalo de nuevo en unos minutos o ' +
      'escríbenos por WhatsApp.',
  })
  assert.deepEqual(google.errores, [
    'No se pudo guardar un comprobante de pago. Error: Lock timeout: another process was ' +
      'holding the lock for too long.',
  ])
})

test('si no se puede anotar la fila, la captura va a la papelera y no se avisa a Pagos', async () => {
  // Sin su fila, nadie sabría de quién es la captura (como en H6).
  const google = googleConUnRecibo()
  const { SpreadsheetApp } = google.globales
  const sinPoderAnotar = {
    ...SpreadsheetApp,
    openById(id: string) {
      const libro = SpreadsheetApp.openById(id)
      return {
        getSheetByName(nombre: string) {
          const hoja = libro.getSheetByName(nombre)
          if (nombre !== 'Comprobantes de pago' || hoja === null) return hoja
          return {
            ...hoja,
            appendRow() {
              throw new Error('Service Spreadsheets failed while accessing document.')
            },
          }
        },
      }
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, SpreadsheetApp: sinPoderAnotar })
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { subido: boolean }).subido, false)
  const captura = google.archivosEnDrive.at(-1)
  assert.match(captura?.nombre ?? '', /^comprobante-/)
  assert.deepEqual(google.archivosEnLaPapelera, [captura?.id])
  assert.equal(google.correosEnviados.length, 0)
})

test('con el comprobante ya en revisión, responde sin leer el archivo ni tomar el candado', async () => {
  // Llamadas repetidas desde la consola no gastan cuota ni hacen esperar a los demás.
  const google = googleConUnRecibo()
  google.filasDeComprobantesDePago.push(['00000000', 'B001-0000001', 'id-ficticio-1', AHORA_DE_PRUEBA])
  let decodificaciones = 0
  const { base64Decode } = google.globales.Utilities
  const contexto = await cargarPaquete({
    ...google.globales,
    Utilities: {
      ...google.globales.Utilities,
      base64Decode(texto: string) {
        decodificaciones += 1
        return base64Decode(texto)
      },
    },
  })
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })
  let candadosTomados = 0
  const { waitLock } = google.candado
  google.candado.waitLock = (espera: number) => {
    candadosTomados += 1
    waitLock(espera)
  }

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje:
      'Ya recibimos la captura de tu pago y está en revisión. Si te equivocaste de captura, ' +
      'escríbenos por WhatsApp.',
  })
  assert.deepEqual({ decodificaciones, candadosTomados }, { decodificaciones: 0, candadosTomados: 0 })
})

test('aplica los cambios de la hoja antes de soltar el candado', async () => {
  // Apps Script puede dejar la fila sin aplicar hasta el final: quien tome el candado
  // después no la vería (documentación de Lock.releaseLock).
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })

  contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })
  contexto.subirRecibo({
    documento: '00000002',
    numeroDeRecibo: 'B001-0000002',
    contenido: PDF_DEL_RECIBO,
    reciboVigente: '',
  })

  assert.equal(google.filasDeComprobantesDePago.length, 2)
  assert.equal(google.filasDeRecibos.length, 3)
  assert.deepEqual(google.filasSinAplicarAlSoltarElCandado, [0, 0, 0])
})

test('sin la dirección del panel de pagos, no guarda la captura y lo registra', async () => {
  // Si no, quedaría un comprobante subido del que Pagos no se entera.
  const google = googleConUnRecibo()
  google.propiedades.valores.delete('URL_DEL_PANEL_DE_PAGOS')
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.subirComprobanteDePago({ sesion, contenido: CAPTURA_DEL_PAGO })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { subido: boolean }).subido, false)
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.equal(google.filasDeComprobantesDePago.length, 1)
  assert.match(google.errores.join('\n'), /Falta la propiedad del script URL_DEL_PANEL_DE_PAGOS/)
})

test('subirComprobanteDePago rechaza datos manipulados', async () => {
  // Lo que llega del navegador puede venir manipulado.
  const google = googleConUnRecibo()
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: FECHA_DE_NACIMIENTO })
  const archivosAntes = google.archivosEnDrive.length

  const respuestas = [
    null,
    'sesion-ficticia-1',
    { sesion: 1, contenido: CAPTURA_DEL_PAGO },
    { sesion: 'x'.repeat(101), contenido: CAPTURA_DEL_PAGO },
    { sesion },
    { sesion, contenido: 5 },
    { sesion, contenido: 'esto no es base64' },
  ].map((datos) => contexto.subirComprobanteDePago(datos))

  const ilegible = {
    subido: false,
    mensaje: 'No pudimos leer el archivo. Elige otro archivo e inténtalo de nuevo.',
  }
  assert.deepEqual(comoLoRecibeElNavegador(respuestas), Array(7).fill(ilegible))
  assert.equal(google.archivosEnDrive.length, archivosAntes)
})
