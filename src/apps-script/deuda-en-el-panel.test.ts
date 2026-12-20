// H9b: desde el panel de pagos, el asistente marca "con deuda" a un preinscrito, con la
// captura de SAP, y el egresado recibe el aviso.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { comoLoRecibeElNavegador } from '../test/dobles-de-google.ts'
import { googleConTresPreinscritos, PDF_DEL_RECIBO } from '../test/panel-de-pagos.ts'
import { AHORA_DE_PRUEBA, cargarPaquete } from '../test/paquete.ts'

// La captura de la deuda en SAP, ficticia, como la sube el panel: en base64.
const BYTES_DE_LA_CAPTURA = [...Buffer.from('%PDF-1.4 captura ficticia de SAP')]
const CAPTURA_DE_LA_DEUDA = Buffer.from(BYTES_DE_LA_CAPTURA).toString('base64')

test('marcarDeuda no deja a una cuenta no autorizada', async () => {
  const google = googleConTresPreinscritos()
  google.cuentaQueEntra.correo = 'egresada@example.com'
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), { marcado: false, mensaje: 'Sin acceso' })
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
})

test('no deja marcar "con deuda" sin subir la captura', async () => {
  // Joel (11/12): sin captura no se puede marcar.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)

  const respuestas = [
    contexto.marcarDeuda({ documento: '00000000' }),
    contexto.marcarDeuda({ documento: '00000000', contenido: '' }),
  ]

  const pideLaCaptura = { marcado: false, mensaje: 'Sube la captura de la deuda en SAP.' }
  assert.deepEqual(comoLoRecibeElNavegador(respuestas), [pideLaCaptura, pideLaCaptura])
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
  assert.equal(google.correosEnviados.length, 0)
})

test('solo marca "con deuda" a un preinscrito sin recibo', async () => {
  // Joel (11/12): el asistente revisa la deuda en SAP antes de emitir el recibo.
  const google = googleConTresPreinscritos()
  google.filasDeRecibos.push([
    '00000002',
    'B001-0000001',
    'id-de-un-recibo-ficticio',
    new Date('2026-12-21T17:00:00Z'),
    'pagos@example.com',
  ])
  const contexto = await cargarPaquete(google.globales)

  const sinPreinscripcion = contexto.marcarDeuda({ documento: '00000009', contenido: CAPTURA_DE_LA_DEUDA })
  const conRecibo = contexto.marcarDeuda({ documento: '00000002', contenido: CAPTURA_DE_LA_DEUDA })

  assert.deepEqual(comoLoRecibeElNavegador([sinPreinscripcion, conRecibo]), [
    { marcado: false, mensaje: 'Ese documento no tiene una preinscripción.' },
    {
      marcado: false,
      mensaje: 'Ese egresado ya tiene su recibo: la deuda se marca antes de emitirlo.',
    },
  ])
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
})

test('envía al egresado un correo con la captura y el correo pagos@usmpvirtual.edu.pe', async () => {
  // Borrador B3 (Joel, 19/12, P18), con "Atentamente," y el logo como todos los correos.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: true,
    mensaje: 'Le avisamos al egresado de su deuda.',
  })
  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, 'egresada@example.com')
  assert.equal(correo?.subject, 'Tu preinscripción está en pausa')
  for (const frase of [
    'Hola, Egresada de Prueba: al revisar tu preinscripción encontramos una deuda pendiente ' +
      'con la USMP; te adjuntamos el detalle.',
    'Para conocer el concepto, la mora y cómo regularizarla, escribe a pagos@usmpvirtual.edu.pe.',
    'Cuando la regularices, antes del miércoles 3 de febrero de 2027, te enviaremos tu recibo ' +
      'para que continúes con tu inscripción.',
    'Atentamente,',
  ]) {
    assert.ok(correo?.body.includes(frase), `el correo dice "${frase}":\n${correo?.body}`)
  }
  assert.deepEqual(
    comoLoRecibeElNavegador(
      correo?.attachments?.map((adjunto) => [adjunto.getName(), adjunto.getBytes()]),
    ),
    [['detalle-de-la-deuda.pdf', BYTES_DE_LA_CAPTURA]],
  )
})

test('el egresado con deuda sale de la lista de pendientes de recibo y pasa a "Con deuda"', async () => {
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)

  contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  const { pendientes, conDeuda } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    pendientes: { documento: string }[]
    conDeuda: unknown[]
  }
  assert.deepEqual(
    pendientes.map(({ documento }) => documento),
    ['00000002', '00000001'],
  )
  assert.deepEqual(conDeuda, [
    {
      documento: '00000000',
      nombre: 'Egresada de Prueba Ficticia Inventada',
      preinscritoEl: '21 de diciembre de 2026',
      comprobante: { tipo: 'boleta' },
    },
  ])
})

test('al volver a entrar, el egresado ve el aviso de deuda', async () => {
  // Criterio de H9b: el mismo aviso de H2, aunque ya se haya preinscrito.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  const respuesta = contexto.ingresarALaApp({ documento: '00000000', fechaNacimiento: '15/03/1990' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    reconocido: true,
    puedeInscribirse: false,
    mensaje:
      'Hola, Egresada de Prueba. Tienes una deuda pendiente con la USMP, así que por ahora no ' +
      'puedes inscribirte. Escribe a pagos@usmpvirtual.edu.pe para conocer el concepto, la mora ' +
      'y otros detalles.',
  })
})

test('guarda la captura en la carpeta privada y registra quién marcó la deuda y cuándo', async () => {
  // Toda acción de Pagos queda registrada, como el recibo de H9.
  const google = googleConTresPreinscritos()
  google.cuentaQueEntra.correo = 'supervision@example.com'
  const contexto = await cargarPaquete(google.globales)

  contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  const captura = google.archivosEnDrive.at(-1)
  assert.equal(captura?.carpeta, 'id-de-prueba-de-la-carpeta-de-documentos')
  assert.equal(captura?.tipo, 'application/pdf')
  // Sin el documento ni el nombre del egresado: la pestaña Deudas los une.
  assert.match(captura?.nombre ?? '', /^deuda-sesion-ficticia-\d+\.pdf$/)
  assert.deepEqual(google.filasDeDeudas.slice(1), [
    ['00000000', 'con deuda', captura?.id, AHORA_DE_PRUEBA, 'supervision@example.com'],
  ])
})

test('si el correo de la deuda no sale, el panel lo dice, no anota la marca y el error se registra sin datos personales', async () => {
  // "Deuda avisada" quiere decir que el egresado recibió el aviso: si no, Pagos lo vuelve a marcar.
  const google = googleConTresPreinscritos()
  const direccionRechazada = {
    sendEmail(correo: { to: string }) {
      throw new Error(`Invalid email: ${correo.to}`)
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, MailApp: direccionRechazada })

  const respuesta = contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: false,
    mensaje: 'No pudimos enviar el aviso al correo del egresado. Inténtalo de nuevo en unos minutos.',
  })
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
  // La captura guardada va a la papelera: no queda una captura sin su fila.
  assert.deepEqual(google.archivosEnLaPapelera, [google.archivosEnDrive.at(-1)?.id])
  assert.deepEqual(google.errores, [
    'No se pudo enviar el correo de la deuda. Error: Invalid email: [correo]',
  ])
})

test('marcarDeuda revisa y anota la marca con el candado puesto', async () => {
  // Una marca y un recibo a la vez leerían los dos "sin recibo": el egresado recibiría el
  // recibo y el aviso de deuda. Aquí otro asistente sube el recibo mientras esta espera.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const { candado, filasDeRecibos } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeRecibos.push(['00000000', 'B001-0000001', 'id-ficticio-1', AHORA_DE_PRUEBA, 'pagos@example.com'])
    waitLock(espera)
  }
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: false,
    mensaje: 'Ese egresado ya tiene su recibo: la deuda se marca antes de emitirlo.',
  })
  assert.equal(google.correosEnviados.length, 0)
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.equal(candado.tomado, false, 'suelta el candado al terminar')
})

test('subirRecibo no emite el recibo a quien quedó con deuda, aunque el panel se abriera antes', async () => {
  // Aquí otro asistente marca la deuda mientras esta subida espera el candado.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const { candado, filasDeDeudas } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeDeudas.push(['00000000', 'con deuda', 'id-ficticio-1', AHORA_DE_PRUEBA, 'pagos@example.com'])
    waitLock(espera)
  }
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000001',
    contenido: PDF_DEL_RECIBO,
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje: 'Ese egresado quedó con deuda. Vuelve a cargar la página: aparece en "Con deuda".',
  })
  assert.equal(google.correosEnviados.length, 0)
  assert.equal(google.filasDeRecibos.length, 1)
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.equal(candado.tomado, false, 'suelta el candado al terminar')
})

test('marcar "sin deuda" a quien regularizó lo devuelve a pendientes de recibo, sin correo', async () => {
  // Joel (19/12, P16): el egresado regulariza y avisa a Pagos; el siguiente correo es el
  // del recibo.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })
  const correosAntes = google.correosEnviados.length

  const respuesta = contexto.marcarSinDeuda({ documento: '00000000' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: true,
    mensaje: 'El egresado volvió a la lista de pendientes de recibo.',
  })
  const { pendientes, conDeuda } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    pendientes: { documento: string }[]
    conDeuda: unknown[]
  }
  assert.deepEqual(
    pendientes.map(({ documento }) => documento),
    ['00000000', '00000002', '00000001'],
  )
  assert.deepEqual(conDeuda, [])
  assert.equal(google.correosEnviados.length, correosAntes)
  assert.deepEqual(google.filasDeDeudas.at(-1), [
    '00000000',
    'sin deuda',
    '',
    AHORA_DE_PRUEBA,
    'pagos@example.com',
  ])
})

test('marcarSinDeuda no deja a una cuenta no autorizada', async () => {
  const google = googleConTresPreinscritos()
  google.filasDeDeudas.push(['00000000', 'con deuda', 'id-ficticio-1', AHORA_DE_PRUEBA, 'pagos@example.com'])
  google.cuentaQueEntra.correo = 'egresada@example.com'
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.marcarSinDeuda({ documento: '00000000' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), { marcado: false, mensaje: 'Sin acceso' })
  assert.equal(google.filasDeDeudas.length, 2)
})

test('solo marca "sin deuda" a quien tiene la deuda marcada, y rechaza datos manipulados', async () => {
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)

  const respuestas = [
    contexto.marcarSinDeuda({ documento: '00000001' }),
    contexto.marcarSinDeuda(null),
    contexto.marcarSinDeuda({ documento: 12345678 }),
  ]

  assert.deepEqual(comoLoRecibeElNavegador(respuestas), [
    {
      marcado: false,
      mensaje: 'Ese egresado no tiene una deuda marcada. Vuelve a cargar la página.',
    },
    { marcado: false, mensaje: 'No pudimos leer la solicitud. Vuelve a cargar la página.' },
    { marcado: false, mensaje: 'No pudimos leer la solicitud. Vuelve a cargar la página.' },
  ])
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
})

test('si a la pestaña Deudas le faltan las columnas de H9b, no envía el aviso ni guarda la captura', async () => {
  // La pestaña de H2 tiene solo ID y Deuda: sin las columnas nuevas, el egresado recibiría
  // el aviso sin que quede la marca, y cada reintento le mandaría otro.
  const google = googleConTresPreinscritos()
  google.filasDeDeudas[0] = ['ID', 'Deuda']
  const contexto = await cargarPaquete(google.globales)
  const archivosAntes = google.archivosEnDrive.length

  assert.throws(
    () => contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA }),
    /A la pestaña Deudas le falta la columna "ID de la captura"/,
  )

  assert.equal(google.correosEnviados.length, 0)
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
})

test('no vuelve a avisar a quien ya tiene la deuda marcada (otro asistente la marcó mientras tanto)', async () => {
  // Dos asistentes con el mismo pendiente a la vista: el egresado recibiría dos avisos.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const { candado, filasDeDeudas } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeDeudas.push(['00000000', 'con deuda', 'id-ficticio-1', AHORA_DE_PRUEBA, 'pagos@example.com'])
    waitLock(espera)
  }
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.marcarDeuda({ documento: '00000000', contenido: CAPTURA_DE_LA_DEUDA })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: false,
    mensaje:
      'Otro asistente ya marcó la deuda de este egresado. Vuelve a cargar la página: aparece ' +
      'en "Con deuda".',
  })
  assert.equal(google.correosEnviados.length, 0)
  assert.equal(google.filasDeDeudas.length, 2)
  assert.equal(google.archivosEnDrive.length, archivosAntes)
})

test('marcarSinDeuda revisa y anota la marca con el candado puesto', async () => {
  // Aquí otro asistente lo marca "sin deuda" mientras esta marca espera el candado.
  const google = googleConTresPreinscritos()
  google.filasDeDeudas.push(['00000000', 'con deuda', 'id-ficticio-1', AHORA_DE_PRUEBA, 'pagos@example.com'])
  const contexto = await cargarPaquete(google.globales)
  const { candado, filasDeDeudas } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeDeudas.push(['00000000', 'sin deuda', '', AHORA_DE_PRUEBA, 'pagos@example.com'])
    waitLock(espera)
  }

  const respuesta = contexto.marcarSinDeuda({ documento: '00000000' })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    marcado: false,
    mensaje: 'Ese egresado no tiene una deuda marcada. Vuelve a cargar la página.',
  })
  assert.equal(google.filasDeDeudas.length, 3)
  assert.equal(candado.tomado, false, 'suelta el candado al terminar')
})

test('rechaza una captura en un formato no permitido, o que no se puede leer', async () => {
  // Como en H6 y H9, el formato se reconoce por los primeros bytes del archivo.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const gif = Buffer.from('GIF89a captura ficticia').toString('base64')

  const respuestas = [
    contexto.marcarDeuda({ documento: '00000000', contenido: gif }),
    contexto.marcarDeuda({ documento: '00000000', contenido: 'esto no es base64!' }),
    contexto.marcarDeuda('datos que no son un objeto'),
  ]

  const ilegible = {
    marcado: false,
    mensaje: 'No pudimos leer la captura. Elige el archivo otra vez e inténtalo de nuevo.',
  }
  assert.deepEqual(comoLoRecibeElNavegador(respuestas), [
    { marcado: false, mensaje: 'La captura debe estar en PDF, PNG o JPG. Elige otro archivo.' },
    ilegible,
    ilegible,
  ])
  assert.deepEqual(google.filasDeDeudas.slice(1), [])
})
