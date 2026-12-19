// H9: el panel de pagos, donde el asistente ve a los preinscritos sin recibo y sube el
// recibo que emitió en SAP.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  comoLoRecibeElNavegador,
  FILAS_DE_PRUEBA_BD_EGRESADOS,
  googleEnMemoria,
} from '../test/dobles-de-google.ts'
import { AHORA_DE_PRUEBA, cargarPaquete } from '../test/paquete.ts'

const SIN_ACCESO = { autorizado: false, mensaje: 'Sin acceso' }
// Un recibo ficticio en PDF, como lo sube el panel: en base64.
const PDF_DEL_RECIBO = Buffer.from('%PDF-1.4 recibo ficticio').toString('base64')
const [TITULOS_DE_BD_EGRESADOS = [], EGRESADA_DE_PRUEBA = []] = FILAS_DE_PRUEBA_BD_EGRESADOS

// Otro egresado ficticio de la MSC, como la egresada de prueba con otro documento y nombre.
function egresadoFicticio(documento: string, nombres: string): unknown[] {
  return [documento, EGRESADA_DE_PRUEBA[1], nombres, ...EGRESADA_DE_PRUEBA.slice(3)]
}

// Tres egresados ficticios preinscritos: 00000000, 00000001 y 00000002.
function googleConTresPreinscritos() {
  const google = googleEnMemoria([
    TITULOS_DE_BD_EGRESADOS,
    EGRESADA_DE_PRUEBA,
    egresadoFicticio('00000001', 'Egresado Uno'),
    egresadoFicticio('00000002', 'Egresada Dos'),
  ])
  google.filasDePreinscripciones.push(
    ['00000001', new Date('2026-12-22T14:00:00Z'), 'Boleta', '', '', ''],
    ['00000000', new Date('2026-12-21T15:00:00Z'), 'Boleta', '', '', ''],
    ['00000002', new Date('2026-12-21T16:00:00Z'), 'Boleta', '', '', ''],
  )
  google.cuentaQueEntra.correo = 'pagos@example.com'
  prepararElCorreoDelRecibo(google)
  return google
}

test('abrirPanelDePagos no deja entrar a una cuenta no autorizada', async () => {
  // Las cuentas autorizadas están en la propiedad CUENTAS_DE_PAGOS. Un egresado entra sin
  // cuenta del dominio, y Apps Script la entrega vacía.
  const google = googleEnMemoria()
  const contexto = await cargarPaquete(google.globales)

  const sinCuenta = contexto.abrirPanelDePagos()
  google.cuentaQueEntra.correo = 'egresada@example.com'
  const otraCuenta = contexto.abrirPanelDePagos()

  assert.deepEqual(comoLoRecibeElNavegador([sinCuenta, otraCuenta]), [SIN_ACCESO, SIN_ACCESO])
})

test('abrirPanelDePagos reconoce la cuenta aunque la propiedad traiga mayúsculas o espacios', async () => {
  // La propiedad la escribe una persona en la configuración del script.
  const google = googleConTresPreinscritos()
  google.propiedades.setProperty('CUENTAS_DE_PAGOS', ' Pagos@Example.com , supervision@example.com')
  const contexto = await cargarPaquete(google.globales)

  const panel = contexto.abrirPanelDePagos()

  assert.equal(panel.autorizado, true)
})

test('sin la propiedad CUENTAS_DE_PAGOS, o con una coma de más, una cuenta vacía no entra', async () => {
  // Una visita sin cuenta del dominio llega con la cuenta vacía: nunca debe ver la lista.
  const google = googleConTresPreinscritos()
  google.cuentaQueEntra.correo = ''
  const contexto = await cargarPaquete(google.globales)

  google.propiedades.deleteProperty('CUENTAS_DE_PAGOS')
  const sinPropiedad = [contexto.abrirPanelDePagos(), contexto.subirRecibo({})]
  google.propiedades.setProperty('CUENTAS_DE_PAGOS', 'pagos@example.com,')
  const conComaDeMas = [contexto.abrirPanelDePagos(), contexto.subirRecibo({})]

  const sinSubir = { subido: false, mensaje: 'Sin acceso' }
  assert.deepEqual(comoLoRecibeElNavegador([...sinPropiedad, ...conComaDeMas]), [
    SIN_ACCESO,
    sinSubir,
    SIN_ACCESO,
    sinSubir,
  ])
})

test('abrirPanelDePagos lista solo a los preinscritos sin recibo, del más antiguo al más reciente', async () => {
  const google = googleConTresPreinscritos()
  // 00000002 ya tiene su recibo.
  google.filasDeRecibos.push([
    '00000002',
    'B001-0000001',
    'id-de-un-recibo-ficticio',
    new Date('2026-12-21T17:00:00Z'),
    'pagos@example.com',
  ])
  const contexto = await cargarPaquete(google.globales)

  const { autorizado, pendientes } = contexto.abrirPanelDePagos()

  assert.deepEqual(comoLoRecibeElNavegador({ autorizado, pendientes }), {
    autorizado: true,
    pendientes: [
      {
        documento: '00000000',
        nombre: 'Egresada de Prueba Ficticia Inventada',
        preinscritoEl: '21 de diciembre de 2026',
        comprobante: { tipo: 'boleta' },
      },
      {
        documento: '00000001',
        nombre: 'Egresado Uno Ficticia Inventada',
        preinscritoEl: '22 de diciembre de 2026',
        comprobante: { tipo: 'boleta' },
      },
    ],
  })
})

test('abrirPanelDePagos también lista a quienes ya tienen recibo, con el número del recibo vigente, para reemplazarlo', async () => {
  // Joel (19/12, P13): un recibo que salió mal se reemplaza. El vigente es el último.
  const google = googleConTresPreinscritos()
  google.filasDeRecibos.push(
    ['00000002', 'B001-0000001', 'id-ficticio-1', new Date('2026-12-21T17:00:00Z'), 'pagos@example.com'],
    ['00000001', 'B001-0000002', 'id-ficticio-2', new Date('2026-12-22T15:00:00Z'), 'pagos@example.com'],
    ['00000002', 'B001-0000003', 'id-ficticio-3', new Date('2026-12-22T16:00:00Z'), 'pagos@example.com'],
  )
  const contexto = await cargarPaquete(google.globales)

  const { conRecibo } = contexto.abrirPanelDePagos()

  assert.deepEqual(comoLoRecibeElNavegador(conRecibo), [
    {
      documento: '00000002',
      nombre: 'Egresada Dos Ficticia Inventada',
      preinscritoEl: '21 de diciembre de 2026',
      comprobante: { tipo: 'boleta' },
      numeroDeRecibo: 'B001-0000003',
    },
    {
      documento: '00000001',
      nombre: 'Egresado Uno Ficticia Inventada',
      preinscritoEl: '22 de diciembre de 2026',
      comprobante: { tipo: 'boleta' },
      numeroDeRecibo: 'B001-0000002',
    },
  ])
})

test('abrirPanelDePagos muestra el comprobante elegido y, con factura, sus datos', async () => {
  // Joel (19/12, P11): Pagos emite la factura con el RUC, la razón social y la dirección fiscal.
  const google = googleConTresPreinscritos()
  google.filasDePreinscripciones[1] = [
    '00000001',
    new Date('2026-12-22T14:00:00Z'),
    'Factura',
    '20000000001',
    'Empresa Ficticia S.A.C.',
    'Av. Inventada 123, Lima',
  ]
  const contexto = await cargarPaquete(google.globales)

  const { pendientes } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    pendientes: { documento: string; comprobante: unknown }[]
  }

  assert.deepEqual(
    pendientes.map(({ documento, comprobante }) => ({ documento, comprobante })),
    [
      { documento: '00000000', comprobante: { tipo: 'boleta' } },
      { documento: '00000002', comprobante: { tipo: 'boleta' } },
      {
        documento: '00000001',
        comprobante: {
          tipo: 'factura',
          ruc: '20000000001',
          razonSocial: 'Empresa Ficticia S.A.C.',
          direccionFiscal: 'Av. Inventada 123, Lima',
        },
      },
    ],
  )
})

test('al subir el recibo, se guarda en la carpeta privada y el egresado pasa a "recibo emitido"', async () => {
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000001',
    contenido: PDF_DEL_RECIBO,
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: true,
    mensaje: 'El recibo quedó emitido.',
  })
  const recibo = google.archivosEnDrive.at(-1)
  assert.equal(recibo?.carpeta, 'id-de-prueba-de-la-carpeta-de-documentos')
  assert.equal(recibo?.tipo, 'application/pdf')
  // Sin el documento ni el nombre del egresado: la pestaña Recibos los une.
  assert.match(recibo?.nombre ?? '', /^recibo-sesion-ficticia-\d+\.pdf$/)
  const { pendientes } = comoLoRecibeElNavegador(contexto.abrirPanelDePagos()) as {
    pendientes: { documento: string }[]
  }
  assert.deepEqual(
    pendientes.map(({ documento }) => documento),
    ['00000002', '00000001'],
  )
})

test('subirRecibo no deja a una cuenta no autorizada', async () => {
  // Cada acción del panel vuelve a revisar la cuenta: el navegador puede llamar a
  // subirRecibo sin haber abierto el panel.
  const google = googleConTresPreinscritos()
  google.cuentaQueEntra.correo = 'egresada@example.com'
  const contexto = await cargarPaquete(google.globales)
  const archivosAntes = google.archivosEnDrive.length

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000001',
    contenido: PDF_DEL_RECIBO,
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), { subido: false, mensaje: 'Sin acceso' })
  assert.equal(google.archivosEnDrive.length, archivosAntes)
  assert.equal(google.filasDeRecibos.length, 1)
})

test('subirRecibo rechaza datos que no son del tipo esperado y un egresado que no está preinscrito', async () => {
  // Lo que llega del navegador puede venir manipulado, aun desde una cuenta autorizada.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const recibo = { documento: '00000000', numeroDeRecibo: 'B001-0000001', contenido: PDF_DEL_RECIBO }

  const ilegibles = [
    null,
    { ...recibo, documento: 12345678 },
    { ...recibo, numeroDeRecibo: 'x'.repeat(31) },
    { ...recibo, contenido: 'esto no es base64' },
  ].map((datos) => contexto.subirRecibo(datos))
  const sinPreinscripcion = contexto.subirRecibo({ ...recibo, documento: '00000009' })

  const ilegible = {
    subido: false,
    mensaje: 'No pudimos leer el recibo. Elige el archivo otra vez e inténtalo de nuevo.',
  }
  assert.deepEqual(comoLoRecibeElNavegador(ilegibles), [ilegible, ilegible, ilegible, ilegible])
  assert.deepEqual(comoLoRecibeElNavegador(sinPreinscripcion), {
    subido: false,
    mensaje: 'Ese documento no tiene una preinscripción.',
  })
  assert.equal(google.filasDeRecibos.length, 1)
})

test('subirRecibo exige el número del recibo de SAP', async () => {
  // Joel (19/12, P12): con el número, Pagos cruza después el comprobante con su recibo.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const recibo = { documento: '00000000', contenido: PDF_DEL_RECIBO }

  const respuestas = [
    contexto.subirRecibo({ ...recibo, numeroDeRecibo: '' }),
    contexto.subirRecibo({ ...recibo, numeroDeRecibo: '   ' }),
  ]

  const sinNumero = { subido: false, mensaje: 'Escribe el número del recibo de SAP.' }
  assert.deepEqual(comoLoRecibeElNavegador(respuestas), [sinNumero, sinNumero])
  assert.equal(google.filasDeRecibos.length, 1)
})

// La guía de pagos de USMP Virtual (Joel, 19/12, P10), un PDF ficticio en el Drive de la
// cuenta dueña, y la dirección de la app para el botón "Subir mi comprobante".
const GUIA_FICTICIA = [...Buffer.from('%PDF-1.4 guia de pagos ficticia')]

function prepararElCorreoDelRecibo(google: ReturnType<typeof googleEnMemoria>): void {
  google.archivosEnDrive.push({
    id: 'id-de-prueba-de-la-guia',
    carpeta: 'id-de-prueba-de-otra-carpeta',
    nombre: 'guia-de-pagos-usmp-virtual.pdf',
    tipo: 'application/pdf',
    bytes: GUIA_FICTICIA,
  })
  google.propiedades.setProperty('ID_GUIA_DE_PAGOS', 'id-de-prueba-de-la-guia')
  google.propiedades.setProperty('URL_DE_LA_APP', 'https://example.com/inscripcion')
}

test('al subir el recibo, envía al egresado el correo con el monto, la fecha límite, el botón y la guía de pagos adjunta', async () => {
  // Borrador B2 (Joel, 19/12, P15) con las formas de pago de P10.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)

  contexto.subirRecibo({ documento: '00000000', numeroDeRecibo: 'B001-0000001', contenido: PDF_DEL_RECIBO })

  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, 'egresada@example.com')
  assert.equal(correo?.subject, 'Tu recibo de pago del Taller Trabajo de Investigación')
  for (const frase of [
    'Hola, Egresada de Prueba: te enviamos adjunto tu recibo de pago por S/ 4,600.',
    'agencias bancarias, agentes, banca móvil o banca por internet',
    'Paga hasta el miércoles 3 de febrero de 2027',
    'una captura en PNG o JPG de la operación exitosa',
    'tu preinscripción se anulará el jueves 4 de febrero de 2027',
  ]) {
    assert.ok(correo?.body.includes(frase), `el correo dice "${frase}":\n${correo?.body}`)
  }
  assert.ok(correo?.htmlBody.includes('href="https://example.com/inscripcion"'), correo?.htmlBody)
  assert.ok(correo?.htmlBody.includes('Subir mi comprobante'), correo?.htmlBody)
  assert.deepEqual(
    comoLoRecibeElNavegador(
      correo?.attachments?.map((adjunto) => [adjunto.getName(), adjunto.getBytes()]),
    ),
    [
      ['recibo-de-pago.pdf', [...Buffer.from('%PDF-1.4 recibo ficticio')]],
      ['guia-de-pagos-usmp-virtual.pdf', GUIA_FICTICIA],
    ],
  )
})

test('sin la propiedad ID_GUIA_DE_PAGOS, el correo del recibo sale sin la guía y lo registra', async () => {
  // La guía la está diseñando la universidad: el recibo no espera por ella.
  const google = googleConTresPreinscritos()
  google.propiedades.deleteProperty('ID_GUIA_DE_PAGOS')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000001',
    contenido: PDF_DEL_RECIBO,
  })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { subido: boolean }).subido, true)
  const [correo] = google.correosEnviados
  assert.deepEqual(
    comoLoRecibeElNavegador(correo?.attachments?.map((adjunto) => adjunto.getName())),
    ['recibo-de-pago.pdf'],
  )
  assert.ok(
    google.avisos.includes(
      'Falta la propiedad del script ID_GUIA_DE_PAGOS: el correo del recibo salió sin la guía de pagos.',
    ),
    google.avisos.join('\n'),
  )
})

test('si la guía de pagos no se puede leer de Drive, el correo del recibo sale sin ella y lo registra', async () => {
  // Por ejemplo, la guía se movió a la papelera: los recibos no se detienen por eso.
  const google = googleConTresPreinscritos()
  google.propiedades.setProperty('ID_GUIA_DE_PAGOS', 'id-de-una-guia-que-ya-no-esta')
  const contexto = await cargarPaquete(google.globales)

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000001',
    contenido: PDF_DEL_RECIBO,
  })

  assert.equal((comoLoRecibeElNavegador(respuesta) as { subido: boolean }).subido, true)
  const [correo] = google.correosEnviados
  assert.deepEqual(
    comoLoRecibeElNavegador(correo?.attachments?.map((adjunto) => adjunto.getName())),
    ['recibo-de-pago.pdf'],
  )
  assert.ok(
    google.errores.some((error) =>
      error.startsWith(
        'No se pudo leer la guía de pagos de la propiedad ID_GUIA_DE_PAGOS: el correo del recibo salió sin la guía.',
      ),
    ),
    google.errores.join('\n'),
  )
})

test('si el correo del recibo no sale, el panel lo dice, el egresado sigue pendiente y el error se registra sin datos personales', async () => {
  // "Recibo emitido" quiere decir que el egresado lo recibió: si no, Pagos lo vuelve a subir.
  const google = googleConTresPreinscritos()
  const direccionRechazada = {
    sendEmail(correo: { to: string }) {
      throw new Error(`Invalid email: ${correo.to}`)
    },
  }
  const contexto = await cargarPaquete({ ...google.globales, MailApp: direccionRechazada })

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000001',
    contenido: PDF_DEL_RECIBO,
  })

  assert.deepEqual(comoLoRecibeElNavegador(respuesta), {
    subido: false,
    mensaje:
      'No pudimos enviar el recibo al correo del egresado. Inténtalo de nuevo en unos minutos.',
  })
  assert.equal(google.filasDeRecibos.length, 1)
  // El archivo guardado va a la papelera: no queda un recibo sin su fila.
  assert.deepEqual(google.archivosEnLaPapelera, [google.archivosEnDrive.at(-1)?.id])
  assert.deepEqual(google.errores, [
    'No se pudo enviar el correo del recibo. Error: Invalid email: [correo]',
  ])
})

test('subirRecibo rechaza un número de recibo que no empieza con letra o número', async () => {
  // En la hoja, un texto que empieza con "=", "+", "-" o "@" se puede tomar como fórmula.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)

  const respuestas = ['=1+1', '+51', '-1', '@a'].map((numeroDeRecibo) =>
    contexto.subirRecibo({ documento: '00000000', numeroDeRecibo, contenido: PDF_DEL_RECIBO }),
  )

  const rechazo = {
    subido: false,
    mensaje: 'El número del recibo debe empezar con una letra o un número.',
  }
  assert.deepEqual(comoLoRecibeElNavegador(respuestas), [rechazo, rechazo, rechazo, rechazo])
  assert.equal(google.correosEnviados.length, 0)
  assert.equal(google.filasDeRecibos.length, 1)
})

test('si a la pestaña Recibos le falta una columna, no guarda el recibo ni envía el correo', async () => {
  // La pestaña se crea a mano: un título mal escrito no debe dejar un correo enviado sin su
  // fila, que el asistente volvería a enviar.
  const google = googleConTresPreinscritos()
  google.filasDeRecibos[0] = ['ID', 'Número de recibo', 'ID del archivo', 'Fecha de emision', 'Cuenta']
  const contexto = await cargarPaquete(google.globales)
  const archivosAntes = google.archivosEnDrive.length

  assert.throws(
    () =>
      contexto.subirRecibo({
        documento: '00000000',
        numeroDeRecibo: 'B001-0000001',
        contenido: PDF_DEL_RECIBO,
      }),
    /A la pestaña Recibos le falta la columna "Fecha de emisión"/,
  )

  assert.equal(google.correosEnviados.length, 0)
  assert.equal(google.archivosEnDrive.length, archivosAntes)
})

test('subirRecibo rechaza un recibo que no está en PDF, PNG o JPG, y guarda un PNG como PNG', async () => {
  // El formato se reconoce por los primeros bytes del archivo, como en H6.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const recibo = { documento: '00000000', numeroDeRecibo: 'B001-0000001' }
  const gif = Buffer.from('GIF89a recibo ficticio').toString('base64')
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]).toString('base64')

  const conGif = contexto.subirRecibo({ ...recibo, contenido: gif })
  const conPng = contexto.subirRecibo({ ...recibo, contenido: png })

  assert.deepEqual(comoLoRecibeElNavegador([conGif, conPng]), [
    { subido: false, mensaje: 'El recibo debe estar en PDF, PNG o JPG. Elige otro archivo.' },
    { subido: true, mensaje: 'El recibo quedó emitido.' },
  ])
  const guardado = google.archivosEnDrive.at(-1)
  assert.equal(guardado?.tipo, 'image/png')
  assert.match(guardado?.nombre ?? '', /^recibo-sesion-ficticia-\d+\.png$/)
  assert.deepEqual(
    comoLoRecibeElNavegador(google.correosEnviados[0]?.attachments?.[0]?.getName()),
    'recibo-de-pago.png',
  )
})

test('reemplazar el recibo envía el nuevo con la nota "Este recibo reemplaza al anterior"', async () => {
  // Joel (19/12, P13): un recibo que salió mal se reemplaza. Mientras no haya comprobantes
  // (H10), siempre se puede.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const recibo = { documento: '00000000', contenido: PDF_DEL_RECIBO }

  contexto.subirRecibo({ ...recibo, numeroDeRecibo: 'B001-0000001' })
  // La página envía el número del recibo vigente que ve el asistente.
  const reemplazo = contexto.subirRecibo({
    ...recibo,
    numeroDeRecibo: 'B001-0000002',
    reciboVigente: 'B001-0000001',
  })

  assert.deepEqual(comoLoRecibeElNavegador(reemplazo), {
    subido: true,
    mensaje: 'El recibo quedó emitido.',
  })
  const [primero, segundo] = google.correosEnviados
  assert.ok(!primero?.body.includes('reemplaza'), primero?.body)
  assert.ok(
    segundo?.body.includes(
      'Hola, Egresada de Prueba: te enviamos adjunto tu recibo de pago por S/ 4,600.\n\n' +
        'Este recibo reemplaza al anterior.',
    ),
    segundo?.body,
  )
  // La pestaña Recibos guarda los dos: el vigente es el último.
  assert.equal(google.filasDeRecibos.length, 3)
})

test('si otro asistente subió un recibo después de abrir el panel, no sube el nuevo y pide recargar', async () => {
  // Los dos asistentes usan la misma cuenta y ven la misma lista: sin esto, el segundo
  // reemplazaría sin saberlo el recibo que el primero acaba de enviar.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const recibo = { documento: '00000000', contenido: PDF_DEL_RECIBO }
  contexto.subirRecibo({ ...recibo, numeroDeRecibo: 'B001-0000001', reciboVigente: '' })
  const archivosAntes = google.archivosEnDrive.length

  // El otro asistente lo veía pendiente, o con un recibo que ya no es el vigente.
  const comoPendiente = contexto.subirRecibo({ ...recibo, numeroDeRecibo: 'B001-0000002' })
  const conOtroVigente = contexto.subirRecibo({
    ...recibo,
    numeroDeRecibo: 'B001-0000002',
    reciboVigente: 'B001-0000000',
  })

  const pideRecargar = {
    subido: false,
    mensaje:
      'Otro asistente ya subió un recibo para este egresado. Vuelve a cargar la página y ' +
      'revísalo antes de subir otro.',
  }
  assert.deepEqual(comoLoRecibeElNavegador([comoPendiente, conOtroVigente]), [
    pideRecargar,
    pideRecargar,
  ])
  assert.equal(google.correosEnviados.length, 1)
  assert.equal(google.filasDeRecibos.length, 2)
  assert.equal(google.archivosEnDrive.length, archivosAntes)
})

test('subirRecibo revisa y anota el recibo con el candado puesto', async () => {
  // Dos subidas a la vez leerían las dos "sin recibo" y enviarían dos primeros recibos. Aquí
  // la otra sube el suyo mientras esta espera el candado.
  const google = googleConTresPreinscritos()
  const contexto = await cargarPaquete(google.globales)
  const { candado, filasDeRecibos } = google
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    filasDeRecibos.push(['00000000', 'B001-0000001', 'id-ficticio-1', AHORA_DE_PRUEBA, 'pagos@example.com'])
    waitLock(espera)
  }

  const respuesta = contexto.subirRecibo({
    documento: '00000000',
    numeroDeRecibo: 'B001-0000002',
    contenido: PDF_DEL_RECIBO,
  })

  assert.equal(
    (comoLoRecibeElNavegador(respuesta) as { mensaje: string }).mensaje,
    'Otro asistente ya subió un recibo para este egresado. Vuelve a cargar la página y ' +
      'revísalo antes de subir otro.',
  )
  assert.equal(google.correosEnviados.length, 0)
  assert.equal(candado.tomado, false, 'suelta el candado al terminar')
})

test('registra quién subió el recibo y cuándo', async () => {
  // Toda acción de Pagos queda registrada. Joel (19/12, P2): la cuenta es la compartida de
  // Pagos, o la de supervisión.
  const google = googleConTresPreinscritos()
  google.cuentaQueEntra.correo = 'supervision@example.com'
  const contexto = await cargarPaquete(google.globales)

  contexto.subirRecibo({ documento: '00000000', numeroDeRecibo: 'B001-0000001', contenido: PDF_DEL_RECIBO })

  assert.deepEqual(google.filasDeRecibos.at(-1), [
    '00000000',
    'B001-0000001',
    google.archivosEnDrive.at(-1)?.id,
    AHORA_DE_PRUEBA,
    'supervision@example.com',
  ])
})
