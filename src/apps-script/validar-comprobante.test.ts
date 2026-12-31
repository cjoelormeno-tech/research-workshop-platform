// H11: el asistente de pagos revisa la captura del pago y la marca válida o no válida.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comoLoRecibeElNavegador } from '../test/dobles-de-google.ts'
import { accesosFicticios, googleConTresPreinscritos, PDF_DEL_RECIBO } from '../test/panel-de-pagos.ts'
import { AHORA_DE_PRUEBA, cargarPaquete } from '../test/paquete.ts'

// 00000000 y 00000002 ya tienen su recibo; 00000001, no.
function googleConDosRecibos() {
  const google = googleConTresPreinscritos()
  google.filasDeRecibos.push(
    ['00000000', 'B001-0000001', 'id-de-un-recibo-ficticio', new Date('2026-12-21T17:00:00Z'), 'pagos@example.com'],
    ['00000002', 'B001-0000002', 'id-de-otro-recibo-ficticio', new Date('2026-12-21T18:00:00Z'), 'pagos@example.com'],
  )
  return google
}

// Una captura ficticia del pago (empieza como un PNG), ya guardada en la carpeta privada,
// y su fila en "Comprobantes de pago".
const BYTES_DE_LA_CAPTURA = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('pago ficticio')]

function conLaCapturaDe(
  google: ReturnType<typeof googleConDosRecibos>,
  documento: string,
  idDelArchivo: string,
  nombre = 'comprobante-ficticio.png',
) {
  google.archivosEnDrive.push({
    id: idDelArchivo,
    carpeta: 'id-de-prueba-de-la-carpeta-de-documentos',
    nombre,
    tipo: 'image/png',
    // Apps Script trabaja con bytes con signo.
    bytes: BYTES_DE_LA_CAPTURA.map((byte) => (byte > 127 ? byte - 256 : byte)),
  })
  google.filasDeComprobantesDePago.push([documento, 'B001-0000001', idDelArchivo, new Date('2026-12-22T15:00:00Z')])
}

test('verComprobanteDePago devuelve la captura en revisión, solo a una cuenta de Pagos', async () => {
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const vista = contexto.verComprobanteDePago({ documento: '00000000' })
  google.cuentaQueEntra.correo = 'otra-cuenta@example.com'
  const sinAcceso = contexto.verComprobanteDePago({ documento: '00000000' })

  assert.deepEqual(comoLoRecibeElNavegador(vista), {
    visto: true,
    tipo: 'image/png',
    contenido: Buffer.from(BYTES_DE_LA_CAPTURA).toString('base64'),
  })
  assert.deepEqual(comoLoRecibeElNavegador(sinAcceso), { visto: false, mensaje: 'Sin acceso' })
})

test('verComprobanteDePago rechaza datos manipulados y, si la captura ya no está en revisión, lo dice', async () => {
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const respuestas = [null, 'texto', { documento: 42 }, { documento: '0'.repeat(200) }].map(
    (datos) => comoLoRecibeElNavegador(contexto.verComprobanteDePago(datos)),
  )
  // 00000002 tiene recibo, pero no subió su captura (o ya la revisó otro asistente).
  const sinCaptura = contexto.verComprobanteDePago({ documento: '00000002' })

  const ilegible = { visto: false, mensaje: 'No pudimos leer la solicitud. Vuelve a cargar la página.' }
  assert.deepEqual(respuestas, [ilegible, ilegible, ilegible, ilegible])
  assert.deepEqual(comoLoRecibeElNavegador(sinCaptura), {
    visto: false,
    mensaje: 'Ese egresado ya no tiene una captura en revisión. Vuelve a cargar la página.',
  })
})

test('verComprobanteDePago solo entrega imágenes PNG o JPG', async () => {
  // La subida solo guarda imágenes; si aun así hubiera otro archivo con nombre de captura
  // (aquí, un PDF), el panel no lo entrega.
  const google = googleConDosRecibos()
  google.archivosEnDrive.push({
    id: 'id-de-un-pdf-ficticio',
    carpeta: 'id-de-prueba-de-la-carpeta-de-documentos',
    nombre: 'comprobante-ficticio.pdf',
    tipo: 'application/pdf',
    bytes: [...Buffer.from('%PDF-1.7\npdf ficticio')],
  })
  google.filasDeComprobantesDePago.push([
    '00000000',
    'B001-0000001',
    'id-de-un-pdf-ficticio',
    new Date('2026-12-22T15:00:00Z'),
  ])
  const contexto = await cargarPaquete(google.globales)

  const vista = contexto.verComprobanteDePago({ documento: '00000000' })

  assert.deepEqual(comoLoRecibeElNavegador(vista), {
    visto: false,
    mensaje: 'Ese archivo no es una imagen PNG o JPG y no se puede mostrar. Avisa al equipo técnico.',
  })
  assert.deepEqual(google.errores, [
    'La fila de "Comprobantes de pago" apunta a un archivo que no es una imagen PNG o JPG.',
  ])
})

test('marcar válido deja al egresado inscrito: anota quién, cuándo y el resultado', async () => {
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: true,
    mensaje: 'El pago quedó validado: el egresado ya está inscrito.',
  })
  assert.deepEqual(google.filasDeValidacionesDePago.slice(1), [
    ['00000000', 'id-de-una-captura-ficticia', 'válido', '', AHORA_DE_PRUEBA, 'pagos@example.com'],
  ])
})

test('marcar válido no deja a una cuenta no autorizada, ni con datos manipulados', async () => {
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const manipulados = [
    null,
    'texto',
    { documento: 42, idDelArchivo: 'id-de-una-captura-ficticia' },
    { documento: '00000000' },
    { documento: '00000000', idDelArchivo: 'x'.repeat(200) },
  ].map((datos) => comoLoRecibeElNavegador(contexto.marcarComprobanteValido(datos)))
  google.cuentaQueEntra.correo = 'otra-cuenta@example.com'
  const sinAcceso = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  const ilegible = { marcado: false, mensaje: 'No pudimos leer la solicitud. Vuelve a cargar la página.' }
  assert.deepEqual(manipulados, [ilegible, ilegible, ilegible, ilegible, ilegible])
  assert.deepEqual(comoLoRecibeElNavegador(sinAcceso), { marcado: false, mensaje: 'Sin acceso' })
  assert.equal(google.filasDeValidacionesDePago.length, 1)
  assert.equal(google.correosEnviados.length, 0)
})

test('marcar válido acepta un ID de Drive del largo real (44 caracteres)', async () => {
  // Los ID del doble de Drive son más cortos que los reales: que un límite no se esconda.
  const idReal = '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE'
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', idReal)
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({ documento: '00000000', idDelArchivo: idReal })

  assert.equal(idReal.length, 44)
  assert.equal((comoLoRecibeElNavegador(respuesta) as { marcado: boolean }).marcado, true)
})

test('el inscrito sale de "en revisión" y el panel lo lista en "Inscritos"', async () => {
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  conLaCapturaDe(google, '00000002', 'id-de-otra-captura-ficticia')
  google.filasDeValidacionesDePago.push([
    '00000000',
    'id-de-una-captura-ficticia',
    'válido',
    '',
    new Date('2026-12-22T16:00:00Z'),
    'pagos@example.com',
  ])
  const contexto = await cargarPaquete(google.globales)

  const panel = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as Record<
    string,
    { documento: string; numeroDeRecibo?: string }[]
  >

  const documentos = (lista: { documento: string }[] = []) => lista.map(({ documento }) => documento)
  assert.deepEqual(documentos(panel.enRevision), ['00000002'])
  assert.deepEqual(documentos(panel.conRecibo), [])
  assert.deepEqual(
    (panel.inscritos ?? []).map(({ documento, numeroDeRecibo }) => ({ documento, numeroDeRecibo })),
    [{ documento: '00000000', numeroDeRecibo: 'B001-0000001' }],
  )
})

test('el panel envía con cada inscrito la fecha en que se validó su pago', async () => {
  // Joel (24/12, punto 7): "Validado el" en lugar de la columna "Aviso", que salía vacía.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  google.filasDeValidacionesDePago.push([
    '00000000',
    'id-de-una-captura-ficticia',
    'válido',
    '',
    // 11:00 en Lima.
    new Date('2026-12-23T16:00:00Z'),
    'pagos@example.com',
  ])
  const contexto = await cargarPaquete(google.globales)

  const { inscritos } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    inscritos: { documento: string; validadoEl?: string }[]
  }

  assert.deepEqual(
    inscritos.map(({ documento, validadoEl }) => ({ documento, validadoEl })),
    [{ documento: '00000000', validadoEl: '23 de diciembre de 2026' }],
  )
})

test('el panel envía con cada egresado de "Con recibo emitido" el motivo y la fecha de su última captura no válida, si no subió otra', async () => {
  // Joel (24/12, punto 5): Pagos ve que la rechazó, por qué y cuándo, hasta que suba otra.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  google.filasDeValidacionesDePago.push([
    '00000000',
    'id-de-una-captura-ficticia',
    'no válido',
    'otro: La captura no muestra el monto',
    new Date('2026-12-22T16:00:00Z'),
    'pagos@example.com',
  ])
  const contexto = await cargarPaquete(google.globales)

  const { conRecibo } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    conRecibo: { documento: string; rechazadoEl?: string; motivoDelRechazo?: string }[]
  }

  assert.deepEqual(
    conRecibo.map(({ documento, rechazadoEl, motivoDelRechazo }) => ({ documento, rechazadoEl, motivoDelRechazo })),
    [
      {
        documento: '00000000',
        rechazadoEl: '22 de diciembre de 2026',
        motivoDelRechazo: 'La captura no muestra el monto',
      },
      // Sin captura rechazada, sin esos datos.
      { documento: '00000002', rechazadoEl: undefined, motivoDelRechazo: undefined },
    ],
  )
})

test('una fecha dañada en "Validaciones de pago" no tumba el panel: esa fecha queda vacía', async () => {
  // Revisión de seguridad: una celda "Fecha" vacía o con texto dejaba el panel sin abrir
  // para todos los asistentes.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  conLaCapturaDe(google, '00000002', 'id-de-otra-captura-ficticia')
  google.filasDeValidacionesDePago.push(
    ['00000000', 'id-de-una-captura-ficticia', 'válido', '', 'ayer', 'pagos@example.com'],
    ['00000002', 'id-de-otra-captura-ficticia', 'no válido', 'monto incompleto', '', 'pagos@example.com'],
  )
  const contexto = await cargarPaquete(google.globales)

  const { autorizado, inscritos, conRecibo } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    autorizado: boolean
    inscritos: { documento: string; validadoEl?: string }[]
    conRecibo: { documento: string; rechazadoEl?: string }[]
  }

  assert.equal(autorizado, true)
  assert.deepEqual(
    inscritos.map(({ documento, validadoEl }) => ({ documento, validadoEl })),
    [{ documento: '00000000', validadoEl: '' }],
  )
  assert.deepEqual(
    conRecibo.map(({ documento, rechazadoEl }) => ({ documento, rechazadoEl })),
    [{ documento: '00000002', rechazadoEl: '' }],
  )
})

test('marcar válido envía el correo T3 con los próximos pasos', async () => {
  // Borrador B5 (Joel, 19/12, P23), con la frase de P11 y los grupos de P43.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  contexto.marcarComprobanteValido({ documento: '00000000', idDelArchivo: 'id-de-una-captura-ficticia' })

  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, 'egresada@example.com')
  assert.equal(correo?.subject, 'Tu inscripción al Taller Trabajo de Investigación está completa')
  for (const frase of [
    'Hola, Egresada de Prueba: validamos tu pago y tu inscripción quedó completa.',
    'Recibirás tu comprobante de pago (boleta o factura) como máximo en 1 día hábil, desde el ' +
      'correo pagos@usmpvirtual.edu.pe.',
    'El taller empieza el lunes 8 de febrero de 2027.',
    'El trabajo se hace en grupos de mínimo dos integrantes: los arma la coordinación o el ' +
      'docente en la primera semana.',
    'Si tienes dudas, escríbenos por WhatsApp.',
    'Atentamente,',
  ]) {
    assert.ok(correo?.body.includes(frase), `el correo dice "${frase}":\n${correo?.body}`)
  }
})

test('el correo T3 lleva el enlace de Canvas, el mismo para todo el piloto', async () => {
  // Joel (20/12, pregunta 38).
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  contexto.marcarComprobanteValido({ documento: '00000000', idDelArchivo: 'id-de-una-captura-ficticia' })

  const [correo] = google.correosEnviados
  assert.ok(correo?.body.includes('Canvas: https://usmp.instructure.com'), correo?.body)
  assert.ok(correo?.htmlBody.includes('<a href="https://usmp.instructure.com">'), correo?.htmlBody)
})

test('el correo T3 lleva el usuario y la contraseña de Canvas de la fila del egresado en "Accesos"', async () => {
  // Joel (20/12, pregunta 38): él los sube a la pestaña "Accesos" de Egresados | USMP Virtual.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  contexto.marcarComprobanteValido({ documento: '00000000', idDelArchivo: 'id-de-una-captura-ficticia' })

  const [correo] = google.correosEnviados
  assert.ok(correo?.body.includes('Usuario: usuario-ficticio-00000000'), correo?.body)
  assert.ok(correo?.body.includes('Contraseña: Clave-Ficticia-00000000'), correo?.body)
  assert.ok(!correo?.body.includes('usuario-ficticio-00000002'), correo?.body)
})

test('si el egresado tiene varias filas en "Accesos", el T3 lleva la última', async () => {
  // Como en los demás registros: si Joel corrige una contraseña, agrega otra fila abajo.
  const google = googleConDosRecibos()
  google.filasDeAccesos.push(accesosFicticios('00000000', 'Egresada de Prueba', 'Clave-Ficticia-Corregida'))
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  contexto.marcarComprobanteValido({ documento: '00000000', idDelArchivo: 'id-de-una-captura-ficticia' })

  const [correo] = google.correosEnviados
  assert.ok(correo?.body.includes('Contraseña: Clave-Ficticia-Corregida'), correo?.body)
})

test('la contraseña de Canvas va escapada en el HTML del T3', async () => {
  // Una contraseña puede traer < o &: no debe romper ni inyectar HTML en el correo.
  const google = googleConDosRecibos()
  google.filasDeAccesos.push(accesosFicticios('00000000', 'Egresada de Prueba', 'a<b>&c'))
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  contexto.marcarComprobanteValido({ documento: '00000000', idDelArchivo: 'id-de-una-captura-ficticia' })

  const [correo] = google.correosEnviados
  assert.ok(correo?.htmlBody.includes('Contraseña: a&lt;b&gt;&amp;c'), correo?.htmlBody)
  assert.ok(correo?.body.includes('Contraseña: a<b>&c'), correo?.body)
})

test('si el correo T3 no sale, no lo anota, el panel lo dice y el error se registra sin datos personales', async () => {
  // "Inscrito" quiere decir que el egresado recibió el T3: si no, Pagos lo vuelve a marcar.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const direccionRechazada = {
    sendEmail(correo: { to: string }) {
      throw new Error(`Invalid email: ${correo.to}`)
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, MailApp: direccionRechazada })

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: false,
    mensaje: 'No pudimos enviar el correo al egresado. Inténtalo de nuevo en unos minutos.',
  })
  assert.deepEqual(google.filasDeValidacionesDePago.slice(1), [])
  assert.deepEqual(google.errores, [
    'No se pudo enviar el correo de la inscripción. Error: Invalid email: [correo]',
  ])
})

test('marcar válido después del cierre envía el T3 con el inicio del taller de la convocatoria del egresado', async () => {
  // Joel (19/12, P38): se validan las capturas subidas hasta el 03/02, aunque Pagos las
  // revise el 04/02 o después, cuando ya no hay convocatoria vigente.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales, new Date('2027-02-04T15:00:00Z'))

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { marcado: boolean }).marcado, true)
  const [correo] = google.correosEnviados
  assert.ok(correo?.body.includes('El taller empieza el lunes 8 de febrero de 2027.'), correo?.body)
})

const MENSAJE_YA_REVISADA =
  'Otro asistente ya revisó esta captura, o el egresado subió otra. Vuelve a cargar la página.'

test('si otro asistente ya revisó esa captura mientras tanto, no la marca y pide recargar', async () => {
  // Los dos asistentes ven la misma lista: el otro la marca mientras este espera el candado.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)
  const { candado, filasDeValidacionesDePago } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeValidacionesDePago.push([
      '00000000',
      'id-de-una-captura-ficticia',
      'válido',
      '',
      AHORA_DE_PRUEBA,
      'pagos@example.com',
    ])
    waitLock(espera)
  }

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), { marcado: false, mensaje: MENSAJE_YA_REVISADA })
  assert.equal(google.filasDeValidacionesDePago.length, 2)
  assert.equal(google.correosEnviados.length, 0)
})

test('si el egresado subió otra captura, no marca la que vio el asistente', async () => {
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  conLaCapturaDe(google, '00000000', 'id-de-otra-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), { marcado: false, mensaje: MENSAJE_YA_REVISADA })
  assert.equal(google.filasDeValidacionesDePago.length, 1)
  assert.equal(google.correosEnviados.length, 0)
})

test('si a la pestaña "Validaciones de pago" le falta una columna, no envía el correo', async () => {
  // La pestaña se crea a mano: sin la columna, el egresado recibiría el T3 sin que quede la
  // validación, y cada reintento le mandaría otro.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  google.filasDeValidacionesDePago[0] = ['ID', 'ID del archivo', 'Resultado', 'Motivo', 'Fecha']
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { marcado: boolean }).marcado, false)
  assert.match(google.errores.join('\n'), /A la pestaña Validaciones de pago le falta la columna "Cuenta"/)
  assert.equal(google.correosEnviados.length, 0)
  assert.deepEqual(google.filasDeValidacionesDePago.slice(1), [])
})

test('si a la pestaña "Accesos" le falta una columna, no envía el correo, no anota la revisión y responde un mensaje amable', async () => {
  // Joel crea la pestaña a mano: sin "Contraseña", el T3 saldría incompleto.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  google.filasDeAccesos[0] = ['ID', 'Apellido Paterno', 'Apellido Materno', 'Nombres', 'Mes', 'Año', 'Usuario']
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: false,
    mensaje:
      'Algo falló en el sistema y no marcamos la captura. Inténtalo de nuevo en unos minutos y, ' +
      'si se repite, avisa al equipo técnico.',
  })
  assert.match(google.errores.join('\n'), /A la pestaña Accesos le falta la columna "Contraseña"/)
  assert.equal(google.correosEnviados.length, 0)
  assert.deepEqual(google.filasDeValidacionesDePago.slice(1), [])
})

const SIN_ACCESOS_A_CANVAS = {
  marcado: false,
  mensaje:
    'Todavía no están sus accesos a Canvas en la pestaña "Accesos". Márcalo válido cuando ' +
    'estén: así su correo los lleva.',
}

test('si el egresado no tiene fila en "Accesos", no lo marca válido y el panel dice que faltan sus accesos a Canvas', async () => {
  // Joel (20/12, pregunta 49): Pagos lo valida cuando Joel suba sus accesos.
  const google = googleConDosRecibos()
  google.filasDeAccesos.splice(1)
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), SIN_ACCESOS_A_CANVAS)
  assert.equal(google.correosEnviados.length, 0)
  assert.deepEqual(google.filasDeValidacionesDePago.slice(1), [])
  assert.deepEqual(google.errores, [])
})

test('si la fila del egresado en "Accesos" tiene vacío el Usuario, no lo marca válido y el panel dice que faltan sus accesos', async () => {
  // Revisiones (20/12): Joel puede cargar primero el ID y los nombres. El T3 saldría vacío
  // y ya no se podría reenviar.
  const google = googleConDosRecibos()
  const fila = accesosFicticios('00000000', 'Egresada de Prueba')
  fila[6] = '  '
  google.filasDeAccesos.push(fila)
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), SIN_ACCESOS_A_CANVAS)
  assert.equal(google.correosEnviados.length, 0)
  assert.deepEqual(google.filasDeValidacionesDePago.slice(1), [])
})

test('si la fila del egresado en "Accesos" tiene vacía la Contraseña, no lo marca válido y el panel dice que faltan sus accesos', async () => {
  const google = googleConDosRecibos()
  google.filasDeAccesos.push(accesosFicticios('00000000', 'Egresada de Prueba', ''))
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), SIN_ACCESOS_A_CANVAS)
  assert.equal(google.correosEnviados.length, 0)
})

test('si la columna ID de "Accesos" tiene un número, no marca válido y registra que va en texto sin formato, sin el número', async () => {
  // Revisión de seguridad (20/12): un carné 001234567 escrito como número queda 1234567, se
  // lee como 01234567 y coincidiría con otro documento: llegaría la contraseña de otra persona.
  const google = googleConDosRecibos()
  google.filasDeAccesos.push([1234567, 'Ficticia', 'Inventada', 'Otro Egresado', 'febrero', 2027, 'otro-usuario', 'otra-clave'])
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { marcado: boolean }).marcado, false)
  assert.equal(google.correosEnviados.length, 0)
  const registro = google.errores.join('\n')
  assert.match(registro, /La columna "ID" de la pestaña Accesos debe estar en texto sin formato/)
  assert.ok(!registro.includes('1234567'), registro)
})

test('si el Usuario o la Contraseña del egresado no es texto, no marca válido y registra que van en texto sin formato', async () => {
  // Revisiones (20/12): Sheets deforma un número (pierde los ceros) o una fecha, y el T3
  // llevaría accesos que no sirven.
  const conUsuarioNumerico = accesosFicticios('00000000', 'Egresada de Prueba')
  conUsuarioNumerico[6] = 123456
  const conContrasenaFecha: unknown[] = accesosFicticios('00000000', 'Egresada de Prueba')
  conContrasenaFecha[7] = new Date('2027-02-01T05:00:00Z')

  for (const fila of [conUsuarioNumerico, conContrasenaFecha]) {
    const google = googleConDosRecibos()
    google.filasDeAccesos.push(fila)
    conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
    const contexto = await cargarPaquete(google.globales)

    const respuesta = contexto.marcarComprobanteValido({
      documento: '00000000',
      idDelArchivo: 'id-de-una-captura-ficticia',
    })

    assert.equal((comoLoRecibeElNavegador(respuesta) as { marcado: boolean }).marcado, false)
    assert.equal(google.correosEnviados.length, 0)
    assert.match(
      google.errores.join('\n'),
      /Las columnas "Usuario" y "Contraseña" de la pestaña Accesos deben estar en texto sin formato/,
    )
  }
})

test('el registro de ejecuciones nunca lleva el usuario ni la contraseña de Canvas, ni cuando el T3 sale ni cuando falla', async () => {
  // Revisión de seguridad (20/12): la contraseña solo va al correo del egresado.
  const direccionRechazada = {
    sendEmail(correo: { to: string }) {
      throw new Error(`Invalid email: ${correo.to}`)
    },
  }
  for (const MailApp of [undefined, direccionRechazada]) {
    const google = googleConDosRecibos()
    conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
    const contexto = await cargarPaquete(MailApp ? { ...google.globales, MailApp } : google.globales)

    contexto.marcarComprobanteValido({ documento: '00000000', idDelArchivo: 'id-de-una-captura-ficticia' })

    const registro = [...google.errores, ...google.avisos].join('\n')
    assert.ok(!registro.includes('usuario-ficticio'), registro)
    assert.ok(!registro.includes('Clave-Ficticia'), registro)
  }
})

test('"Accesos" se lee del archivo de la propiedad ID_ACCESOS_A_CANVAS', async () => {
  // Pregunta 50 (20/12): "Accesos" va en Egresados | USMP Virtual y las dos propiedades
  // llevan el mismo ID, pero la app lee la suya: así se puede mover sin tocar el código.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const validada = contexto.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })
  google.propiedades.deleteProperty('ID_ACCESOS_A_CANVAS')
  conLaCapturaDe(google, '00000002', 'id-de-otra-captura-ficticia')
  const sinLaPropiedad = contexto.marcarComprobanteValido({
    documento: '00000002',
    idDelArchivo: 'id-de-otra-captura-ficticia',
  })

  assert.equal((comoLoRecibeElNavegador(validada) as { marcado: boolean }).marcado, true)
  assert.equal((comoLoRecibeElNavegador(sinLaPropiedad) as { marcado: boolean }).marcado, false)
  assert.match(google.errores.join('\n'), /Falta la propiedad del script ID_ACCESOS_A_CANVAS/)
})

test('si al marcar falta un dato de configuración, responde un mensaje amable y registra el error sin datos personales', async () => {
  // Revisión de código: antes, el error llegaba a la página como "revisa tu conexión".
  const sinPreinscripcion = googleConDosRecibos()
  conLaCapturaDe(sinPreinscripcion, '00000000', 'id-de-una-captura-ficticia')
  const filas = sinPreinscripcion.filasDePreinscripciones
  filas.splice(filas.findIndex((fila) => fila[0] === '00000000'), 1)
  const alValidar = await cargarPaquete(sinPreinscripcion.globales)
  const sinUrlDeLaApp = googleConDosRecibos()
  conLaCapturaDe(sinUrlDeLaApp, '00000000', 'id-de-una-captura-ficticia')
  sinUrlDeLaApp.propiedades.deleteProperty('URL_DE_LA_APP')
  const alRechazar = await cargarPaquete(sinUrlDeLaApp.globales)

  const validada = alValidar.marcarComprobanteValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
  })
  const rechazada = alRechazar.marcarComprobanteNoValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
    motivo: 'archivo ilegible',
    detalle: '',
  })

  const fallo = {
    marcado: false,
    mensaje:
      'Algo falló en el sistema y no marcamos la captura. Inténtalo de nuevo en unos minutos y, ' +
      'si se repite, avisa al equipo técnico.',
  }
  assert.deepEqual(comoLoRecibeElNavegador(validada), fallo)
  assert.deepEqual(comoLoRecibeElNavegador(rechazada), fallo)
  assert.deepEqual(sinPreinscripcion.errores, [
    'No se pudo marcar una captura de pago. Error: El egresado de la captura no tiene una preinscripción.',
  ])
  assert.equal(sinUrlDeLaApp.errores.length, 1)
  assert.equal(sinPreinscripcion.correosEnviados.length + sinUrlDeLaApp.correosEnviados.length, 0)
})

// La captura de 00000000, ya revisada como "válido" por Pagos.
function conElPagoValidado(google: ReturnType<typeof googleConDosRecibos>) {
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  google.filasDeValidacionesDePago.push([
    '00000000',
    'id-de-una-captura-ficticia',
    'válido',
    '',
    new Date('2026-12-22T16:00:00Z'),
    'pagos@example.com',
  ])
}

test('subirRecibo no reemplaza el recibo de un inscrito', async () => {
  // El panel ya no lo ofrece, pero otro asistente pudo tenerlo abierto desde antes.
  const google = googleConDosRecibos()
  conElPagoValidado(google)
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000009',
    contenido: PDF_DEL_RECIBO,
    reciboVigente: 'B001-0000001',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje:
      'Ese egresado ya está inscrito: su recibo ya no se reemplaza. Vuelve a cargar la ' +
      'página: aparece en "Inscritos".',
  })
  assert.equal(google.filasDeRecibos.length, 3)
  assert.equal(google.correosEnviados.length, 0)
})

test('al volver a entrar, el inscrito ve que su inscripción está completa y no puede subir otro comprobante', async () => {
  const google = googleConDosRecibos()
  conElPagoValidado(google)
  const contexto = await cargarPaquete(google.globales)

  const respuesta = comoLoRecibeElNavegador(
    contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: '15/03/1990' }),
  ) as Record<string, unknown>

  assert.equal(respuesta.puedeSubirComprobanteDePago, undefined)
  assert.equal(respuesta.preinscrito, true)
  assert.equal(
    respuesta.mensaje,
    'Bienvenido(a), Egresada de Prueba. Tu inscripción está completa: te enviamos a tu correo ' +
      'los próximos pasos.',
  )
})

test('marcar no válido avisa al egresado con el motivo y el botón para subir otro comprobante', async () => {
  // Borrador B4 (Joel, 19/12, P22) y motivos de P21.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarComprobanteNoValido({
    documento: '00000000',
    idDelArchivo: 'id-de-una-captura-ficticia',
    motivo: 'monto incompleto',
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: true,
    mensaje: 'Le avisamos al egresado para que suba otra captura.',
  })
  assert.deepEqual(google.filasDeValidacionesDePago.slice(1), [
    ['00000000', 'id-de-una-captura-ficticia', 'no válido', 'monto incompleto', AHORA_DE_PRUEBA, 'pagos@example.com'],
  ])
  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, 'egresada@example.com')
  assert.equal(correo?.subject, 'Necesitamos que vuelvas a subir tu comprobante')
  for (const frase of [
    'Hola, Egresada de Prueba: revisamos tu comprobante y no pudimos validarlo por este ' +
      'motivo: monto incompleto.',
    'Sube un nuevo comprobante hasta el miércoles 3 de febrero de 2027 con este botón:',
    'Subir otro comprobante: https://example.com/inscripcion',
    'Si tienes dudas, escríbenos por WhatsApp.',
    'Atentamente,',
  ]) {
    assert.ok(correo?.body.includes(frase), `el correo dice "${frase}":\n${correo?.body}`)
  }
  assert.ok(correo?.htmlBody.includes('>Subir otro comprobante</a>'), correo?.htmlBody)
})

test('marcar no válido exige un motivo de la lista, y texto si es "Otro"; no deja a una cuenta no autorizada', async () => {
  // Joel (19/12, P21): monto incompleto, pago no encontrado en SAP, archivo ilegible, no
  // corresponde al recibo, y "Otro" con texto libre.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)
  const marcar = (cambios: Record<string, unknown>) =>
    comoLoRecibeElNavegador(
      contexto.marcarComprobanteNoValido({
        documento: '00000000',
        idDelArchivo: 'id-de-una-captura-ficticia',
        ...cambios,
      }),
    )

  const rechazos = [
    marcar({ motivo: '' }),
    marcar({ motivo: 'cualquier otro' }),
    marcar({ motivo: 42 }),
    marcar({ motivo: 'otro', detalle: '   ' }),
    marcar({ motivo: 'otro', detalle: '=HYPERLINK("x")' }),
    marcar({ motivo: 'otro', detalle: 'x'.repeat(201) }),
  ]
  google.cuentaQueEntra.correo = 'otra-cuenta@example.com'
  const sinAcceso = marcar({ motivo: 'monto incompleto' })
  google.cuentaQueEntra.correo = 'pagos@example.com'
  const conOtro = marcar({ motivo: 'otro', detalle: 'La captura es de un pago ficticio de otra persona' })

  const ilegible = { marcado: false, mensaje: 'No pudimos leer la solicitud. Vuelve a cargar la página.' }
  assert.deepEqual(rechazos, [
    { marcado: false, mensaje: 'Elige el motivo.' },
    ilegible,
    ilegible,
    { marcado: false, mensaje: 'Escribe el motivo.' },
    { marcado: false, mensaje: 'El motivo debe empezar con una letra o un número.' },
    ilegible,
  ])
  assert.deepEqual(sinAcceso, { marcado: false, mensaje: 'Sin acceso' })
  assert.equal((conOtro as { marcado: boolean }).marcado, true)
  assert.deepEqual(
    google.filasDeValidacionesDePago.slice(1).map((fila) => fila[3]),
    ['otro: La captura es de un pago ficticio de otra persona'],
  )
  assert.equal(google.correosEnviados.length, 1)
  assert.ok(
    google.correosEnviados[0]?.body.includes(
      'no pudimos validarlo por este motivo: La captura es de un pago ficticio de otra persona.',
    ),
    google.correosEnviados[0]?.body,
  )
})

test('después de uno no válido, el egresado ve el motivo al entrar y puede subir otro, que vuelve a "en revisión"', async () => {
  const google = googleConDosRecibos()
  google.propiedades.setProperty('URL_DEL_PANEL_DE_PAGOS', 'https://example.com/exec?vista=pagos')
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  google.filasDeValidacionesDePago.push([
    '00000000',
    'id-de-una-captura-ficticia',
    'no válido',
    'otro: La captura no muestra el monto',
    new Date('2026-12-22T16:00:00Z'),
    'pagos@example.com',
  ])
  const contexto = await cargarPaquete(google.globales)

  const ingreso = comoLoRecibeElNavegador(
    contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: '15/03/1990' }),
  ) as { sesion: string; mensaje: string; puedeSubirComprobanteDePago?: boolean }
  const subida = contexto.subirComprobanteDePago({
    sesion: ingreso.sesion,
    contenido: Buffer.from(BYTES_DE_LA_CAPTURA).toString('base64'),
  })

  assert.equal(ingreso.puedeSubirComprobanteDePago, true)
  assert.equal(
    ingreso.mensaje,
    'Bienvenido(a), Egresada de Prueba. Pagos no pudo validar la captura de tu pago por este ' +
      'motivo: La captura no muestra el monto. Sube otra captura aquí.',
  )
  assert.equal((comoLoRecibeElNavegador(subida) as { subido: boolean }).subido, true)
  const { enRevision } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    enRevision: { documento: string }[]
  }
  assert.deepEqual(
    enRevision.map(({ documento }) => documento),
    ['00000000'],
  )
})

test('al entrar, ingresarALaApp marca que Pagos no validó la captura, para el icono de alerta (H22)', async () => {
  const google = googleConDosRecibos()
  google.propiedades.setProperty('URL_DEL_PANEL_DE_PAGOS', 'https://example.com/exec?vista=pagos')
  const contexto = await cargarPaquete(google.globales)
  const entrar = () =>
    comoLoRecibeElNavegador(
      contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: '15/03/1990' }),
    ) as { capturaNoValida?: boolean }
  const conSuRecibo = entrar()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  google.filasDeValidacionesDePago.push([
    '00000000',
    'id-de-una-captura-ficticia',
    'no válido',
    'otro: La captura no muestra el monto',
    new Date('2026-12-22T16:00:00Z'),
    'pagos@example.com',
  ])

  const conLaCapturaNoValida = entrar()

  assert.equal(conSuRecibo.capturaNoValida, undefined)
  assert.equal(conLaCapturaNoValida.capturaNoValida, true)
})

test('subirComprobanteDePago no acepta otra captura de un inscrito', async () => {
  // La página ya no lo ofrece, pero pudo quedar abierta desde antes de la validación.
  const google = googleConDosRecibos()
  google.propiedades.setProperty('URL_DEL_PANEL_DE_PAGOS', 'https://example.com/exec?vista=pagos')
  conElPagoValidado(google)
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: '15/03/1990' })
  const filasAntes = google.filasDeComprobantesDePago.length

  const respuesta = contexto.subirComprobanteDePago({
    sesion,
    contenido: Buffer.from(BYTES_DE_LA_CAPTURA).toString('base64'),
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje: 'Tu inscripción ya está completa: no hace falta subir otra captura.',
  })
  assert.equal(google.filasDeComprobantesDePago.length, filasAntes)
  assert.equal(google.correosEnviados.length, 0)
})

test('subirComprobanteDePago vuelve a revisar, con el candado puesto, que el egresado no quedó inscrito mientras tanto', async () => {
  // Revisión de seguridad: con dos pestañas, una sube una captura y Pagos la valida mientras
  // la otra espera el candado. La segunda no debe dejar al inscrito con otra en revisión.
  const google = googleConDosRecibos()
  google.propiedades.setProperty('URL_DEL_PANEL_DE_PAGOS', 'https://example.com/exec?vista=pagos')
  const contexto = await cargarPaquete(google.globales)
  const { sesion } = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: '15/03/1990' })
  const { candado } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    candado.waitLock = waitLock
    conElPagoValidado(google)
    waitLock(espera)
  }

  const respuesta = contexto.subirComprobanteDePago({
    sesion,
    contenido: Buffer.from(BYTES_DE_LA_CAPTURA).toString('base64'),
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje: 'Tu inscripción ya está completa: no hace falta subir otra captura.',
  })
  assert.equal(google.filasDeComprobantesDePago.length, 2)
})

test('después de uno no válido, Pagos puede reemplazar el recibo desde "Con recibo emitido"', async () => {
  // Joel (20/12, pregunta 46): el egresado ya no tiene una captura en revisión.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-captura-ficticia')
  google.filasDeValidacionesDePago.push([
    '00000000',
    'id-de-una-captura-ficticia',
    'no válido',
    'no corresponde al recibo',
    new Date('2026-12-22T16:00:00Z'),
    'pagos@example.com',
  ])
  const contexto = await cargarPaquete(google.globales)

  const { conRecibo } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    conRecibo: { documento: string }[]
  }
  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000009',
    contenido: PDF_DEL_RECIBO,
    reciboVigente: 'B001-0000001',
  })

  assert.deepEqual(
    conRecibo.map(({ documento }) => documento),
    ['00000000', '00000002'],
  )
  assert.deepEqual(comoLoRecibeElNavegador(respuesta), { subido: true, mensaje: 'El recibo quedó emitido.' })
})

test('verComprobanteDePago solo entrega archivos que guardó la subida: no un DNI ni una firma de la carpeta privada', async () => {
  // Revisión de seguridad: la firma siempre es PNG o JPG. Si alguien pusiera en la hoja el ID
  // de una firma, el panel no debe mostrarla.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-una-firma-ficticia', 'firma-ficticia.png')
  const contexto = await cargarPaquete(google.globales)

  const vista = contexto.verComprobanteDePago({ documento: '00000000' })

  assert.deepEqual(comoLoRecibeElNavegador(vista), {
    visto: false,
    mensaje: 'Ese archivo no es una captura de pago y no se puede mostrar. Avisa al equipo técnico.',
  })
  assert.deepEqual(google.errores, [
    'La fila de "Comprobantes de pago" apunta a un archivo que no es una captura de pago.',
  ])
})

test('verComprobanteDePago solo entrega archivos de la carpeta privada', async () => {
  // Un archivo con nombre de captura fuera de la carpeta no lo guardó la subida.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-otra-imagen-ficticia')
  google.archivosEnDrive.push({ ...google.archivosEnDrive.pop()!, carpeta: 'id-de-otra-carpeta-ficticia' })
  const contexto = await cargarPaquete(google.globales)

  const vista = contexto.verComprobanteDePago({ documento: '00000000' })

  assert.deepEqual(comoLoRecibeElNavegador(vista), {
    visto: false,
    mensaje: 'Ese archivo no es una captura de pago y no se puede mostrar. Avisa al equipo técnico.',
  })
  assert.deepEqual(google.errores, [
    'La fila de "Comprobantes de pago" apunta a un archivo que no es una captura de pago.',
  ])
})

test('verComprobanteDePago no entrega una captura que Pagos ya revisó', async () => {
  const google = googleConDosRecibos()
  conElPagoValidado(google)
  const contexto = await cargarPaquete(google.globales)

  const vista = contexto.verComprobanteDePago({ documento: '00000000' })

  assert.deepEqual(comoLoRecibeElNavegador(vista), {
    visto: false,
    mensaje: 'Ese egresado ya no tiene una captura en revisión. Vuelve a cargar la página.',
  })
})

test('el panel lista los comprobantes en revisión del más antiguo al más reciente, con la fecha de subida', async () => {
  // 00000000 se preinscribió antes, pero 00000002 subió primero su captura.
  const google = googleConDosRecibos()
  google.filasDeComprobantesDePago.push(
    ['00000002', 'B001-0000002', 'id-de-una-captura-ficticia', new Date('2026-12-21T19:00:00Z')],
    ['00000000', 'B001-0000001', 'id-de-otra-captura-ficticia', new Date('2026-12-22T15:00:00Z')],
  )
  const contexto = await cargarPaquete(google.globales)

  const { enRevision } = contexto.abrirPanelDePagos()

  const lista = comoLoRecibeElNavegador(enRevision) as { documento: string; subidoEl: string }[]
  assert.deepEqual(
    lista.map(({ documento, subidoEl }) => ({ documento, subidoEl })),
    [
      { documento: '00000002', subidoEl: '21 de diciembre de 2026' },
      { documento: '00000000', subidoEl: '22 de diciembre de 2026' },
    ],
  )
})

test('el panel envía con cada captura en revisión su ID, para que la página lo devuelva al marcarla', async () => {
  // Si otro asistente la revisa, o el egresado sube otra, el ID ya no coincide y no se marca.
  const google = googleConDosRecibos()
  conLaCapturaDe(google, '00000000', 'id-de-la-captura-ficticia')
  const contexto = await cargarPaquete(google.globales)

  const { enRevision } = contexto.abrirPanelDePagos()

  const lista = comoLoRecibeElNavegador(enRevision) as { documento: string; idDelArchivo: string }[]
  assert.deepEqual(
    lista.map(({ documento, idDelArchivo }) => ({ documento, idDelArchivo })),
    [{ documento: '00000000', idDelArchivo: 'id-de-la-captura-ficticia' }],
  )
})
