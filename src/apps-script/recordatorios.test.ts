// H12 y H14: el activador diario de Apps Script llama a enviarRecordatorios cada mañana.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { FILAS_DE_PRUEBA_BD_CALENDARIO, googleEnMemoria } from '../test/dobles-de-google.ts'
import { googleConTresPreinscritos } from '../test/panel-de-pagos.ts'
import { cargarPaquete } from '../test/paquete.ts'

// Entre las 8 y las 9 de la mañana, cuando corre el activador.
const enLaManana = (dia: string) => new Date(`${dia}T08:30:00-05:00`)

function reciboDe(documento: string, fecha = '2026-12-21T17:00:00Z') {
  return [documento, `B001-${documento}`, `id-del-recibo-${documento}`, new Date(fecha), 'pagos@example.com']
}

// 00000000 y 00000002 se preinscribieron el 21/12, y 00000001, el 22/12. Los tres tienen
// su recibo.
function googleConTresRecibos() {
  const google = googleConTresPreinscritos()
  // El activador no es una persona que abre la app.
  google.cuentaQueEntra.correo = ''
  google.filasDeRecibos.push(
    reciboDe('00000000'),
    reciboDe('00000002'),
    reciboDe('00000001', '2026-12-22T17:00:00Z'),
  )
  return google
}

// Una egresada preinscrita en el piloto y con recibo, con otras filas en BD_Calendario.
function googleConUnaPreinscritaYCalendario(filasDeCalendario: unknown[][]) {
  const google = googleEnMemoria(undefined, undefined, filasDeCalendario)
  google.propiedades.setProperty('URL_DE_LA_APP', 'https://example.com/inscripcion')
  google.filasDePreinscripciones.push(['00000000', new Date('2026-12-21T15:00:00Z'), 'Boleta', '', '', ''])
  google.filasDeRecibos.push(reciboDe('00000000'))
  return google
}

// Cualquiera puede llamar a la función desde el navegador: el error no lleva ningún detalle.
const ERROR_SIN_DETALLE = {
  message: 'Los recordatorios de pago no salieron completos. Revisa el registro de ejecuciones.',
}

// Si alguno no sale, la ejecución termina con error: así Google le avisa a la cuenta dueña.
// Cuántos fueron y el detalle de cada uno, sin datos personales, van al registro.
function enviarConFallas(
  google: ReturnType<typeof googleEnMemoria>,
  contexto: Awaited<ReturnType<typeof cargarPaquete>>,
  cuantas: number,
) {
  assert.throws(() => contexto.enviarRecordatorios(), ERROR_SIN_DETALLE)
  assert.equal(
    google.errores.at(-1),
    `Los recordatorios de pago no salieron completos. Error: Recordatorios que no salieron: ${cuantas}.`,
  )
}

test('el activador diario llama a enviarRecordatorios, que envía T2.1 a quien cumple 3 días de preinscrito, con recibo y sin comprobante', async () => {
  // Borrador B6 (Joel, 19/12, P35).
  const google = googleConTresPreinscritos()
  google.filasDeRecibos.push(reciboDe('00000000'))
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-24'))

  contexto.enviarRecordatorios()

  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, 'egresada@example.com')
  assert.equal(correo?.subject, 'Tu pago del Taller Trabajo de Investigación está pendiente')
  assert.equal(
    correo?.body,
    [
      'Hola, Egresada de Prueba: tu recibo de S/ 4,600 sigue pendiente de pago.',
      'Puedes pagar hasta el miércoles 3 de febrero de 2027 y subir tu comprobante con este botón:',
      'Subir mi comprobante: https://example.com/inscripcion',
      'Si tienes dudas, escríbenos por WhatsApp.',
      'WhatsApp: https://wa.me/51963896895',
      'Atentamente,\nTaller Trabajo de Investigación – USMP Virtual',
    ].join('\n\n'),
  )
  assert.ok(correo?.htmlBody.includes('href="https://example.com/inscripcion"'), correo?.htmlBody)
})

test('no envía nada si nadie cumple 3 días', async () => {
  const google = googleConTresRecibos()
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-23'))

  contexto.enviarRecordatorios()

  assert.deepEqual(google.correosEnviados, [])
})

test('anota cada envío en "Recordatorios" y no envía dos veces al mismo egresado', async () => {
  const google = googleConTresRecibos()
  const manana = enLaManana('2026-12-24')
  const contexto = await cargarPaquete(google.globales, manana)

  contexto.enviarRecordatorios()
  contexto.enviarRecordatorios()

  assert.equal(google.correosEnviados.length, 2)
  assert.deepEqual(google.filasDeRecordatorios.slice(1), [
    ['00000000', 'T2.1', manana],
    ['00000002', 'T2.1', manana],
  ])

  // La mañana siguiente solo le toca a quien se preinscribió un día después.
  const elDiaSiguiente = await cargarPaquete(google.globales, enLaManana('2026-12-26'))
  elDiaSiguiente.enviarRecordatorios()

  assert.equal(google.correosEnviados.length, 3)
  assert.equal(google.filasDeRecordatorios.at(-1)?.[0], '00000001')
})

test('usa la fecha del recibo vigente si Pagos lo emitió después del tercer día', async () => {
  const google = googleConTresPreinscritos()
  // Pagos reemplazó su primer recibo (P13): vale el último.
  google.filasDeRecibos.push(
    reciboDe('00000000', '2026-12-26T15:00:00Z'),
    reciboDe('00000000', '2026-12-28T15:00:00Z'),
  )

  const alTercerDiaDelPrimero = await cargarPaquete(google.globales, enLaManana('2026-12-29'))
  alTercerDiaDelPrimero.enviarRecordatorios()
  assert.equal(google.correosEnviados.length, 0)

  const alTercerDiaDelVigente = await cargarPaquete(google.globales, enLaManana('2026-12-31'))
  alTercerDiaDelVigente.enviarRecordatorios()
  assert.equal(google.correosEnviados.length, 1)
})

test('no envía a quien se preinscribió en una convocatoria que ya cerró', async () => {
  // BD_Calendario ya tiene la convocatoria de abril: quien no pagó en la del piloto no debe
  // recibir un recordatorio con las fechas de abril.
  const google = googleConTresRecibos()
  const contexto = await cargarPaquete(google.globales, enLaManana('2027-04-06'))

  contexto.enviarRecordatorios()

  assert.deepEqual(google.correosEnviados, [])
})

test('si un correo falla, no lo anota, lo registra sin datos personales y los demás salen', async () => {
  const google = googleConTresRecibos()
  const { sendEmail } = google.globales.MailApp
  // Como MailApp con una dirección mal escrita: la pone en el mensaje de error.
  let falla = true
  google.globales.MailApp.sendEmail = (correo) => {
    if (falla && correo.body.includes('Egresada de Prueba')) {
      throw new Error(`Invalid email: ${correo.to}`)
    }
    return sendEmail(correo)
  }
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  enviarConFallas(google, contexto, 1)

  assert.deepEqual(
    google.filasDeRecordatorios.slice(1).map(([documento]) => documento),
    ['00000001', '00000002'],
  )
  assert.deepEqual(google.errores.slice(0, -1), [
    'No se pudo enviar el recordatorio de pago de la fila 3 de "Preinscripciones". Error: Invalid email: [correo]',
  ])

  // La mañana siguiente lo vuelve a intentar.
  falla = false
  const elDiaSiguiente = await cargarPaquete(google.globales, enLaManana('2026-12-29'))
  elDiaSiguiente.enviarRecordatorios()
  assert.equal(google.filasDeRecordatorios.at(-1)?.[0], '00000000')
})

test('si a "Recordatorios" le falta una columna, no envía ningún correo', async () => {
  // Sin poder anotarlo, el mismo recordatorio saldría cada mañana.
  for (const falta of ['ID', 'Recordatorio', 'Fecha']) {
    const google = googleConTresRecibos()
    google.filasDeRecordatorios[0] = ['ID', 'Recordatorio', 'Fecha'].filter((titulo) => titulo !== falta)
    const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

    // El error detiene la ejecución: Apps Script se lo avisa por correo a la cuenta dueña.
    assert.throws(() => contexto.enviarRecordatorios(), ERROR_SIN_DETALLE)
    assert.match(google.errores.join('\n'), new RegExp(`le falta la columna "${falta}"`))
    assert.deepEqual(google.correosEnviados, [], falta)
  }
})

test('si el egresado sube su comprobante mientras salen los demás, o ya le llegó de otra ejecución, no recibe el suyo', async () => {
  const google = googleConTresRecibos()
  const { candado, filasDeComprobantesDePago, filasDeRecordatorios } = google
  const { waitLock } = candado
  const manana = enLaManana('2026-12-28')
  // Las dos cosas pasan mientras la app espera el candado del primer correo (00000001).
  candado.waitLock = (espera: number) => {
    candado.waitLock = waitLock
    filasDeComprobantesDePago.push(['00000002', 'B001-00000002', 'id-de-una-captura', manana])
    filasDeRecordatorios.push(['00000000', 'T2.1', manana])
    waitLock(espera)
  }
  const contexto = await cargarPaquete(google.globales, manana)

  contexto.enviarRecordatorios()

  assert.equal(google.correosEnviados.length, 1)
  assert.ok(google.correosEnviados[0]?.body.includes('Egresado Uno'), google.correosEnviados[0]?.body)
  assert.equal(candado.tomado, false, 'suelta el candado al terminar')
})

test('antes de las 8 a. m. y desde las 12 del mediodía de Lima no envía nada, aunque alguien llame a la función', async () => {
  // El navegador puede llamar a cualquier función visible de Apps Script (google.script.run).
  const google = googleConTresRecibos()

  for (const hora of ['00:05', '07:59', '12:00', '23:59']) {
    const contexto = await cargarPaquete(google.globales, new Date(`2026-12-28T${hora}:00-05:00`))
    contexto.enviarRecordatorios()
    assert.deepEqual(google.correosEnviados, [], hora)
  }

  const alAbrir = await cargarPaquete(google.globales, new Date('2026-12-28T08:00:00-05:00'))
  alAbrir.enviarRecordatorios()
  assert.equal(google.correosEnviados.length, 3)
})

test('una preinscripción o un recibo con la fecha dañada no detiene los demás, y lo registra', async () => {
  const google = googleConTresRecibos()
  // 00000001 es la primera fila de "Preinscripciones"; el recibo de 00000000, el primero.
  google.filasDePreinscripciones[1] = ['00000001', '', 'Boleta', '', '', '']
  google.filasDeRecibos[1] = ['00000000', 'B001-00000000', 'id-del-recibo', 'ayer', 'pagos@example.com']
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  enviarConFallas(google, contexto, 2)

  assert.equal(google.correosEnviados.length, 1)
  assert.equal(google.filasDeRecordatorios.at(-1)?.[0], '00000002')
  assert.match(google.errores[0] ?? '', /de la fila 2 de "Preinscripciones"/)
  assert.match(google.errores[1] ?? '', /de la fila 3 de "Preinscripciones"/)
})

test('si BD_Calendario ya no tiene la convocatoria de una preinscripción, lo registra', async () => {
  const google = googleConUnaPreinscritaYCalendario(FILAS_DE_PRUEBA_BD_CALENDARIO.slice(0, 1))
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  enviarConFallas(google, contexto, 1)

  assert.deepEqual(google.correosEnviados, [])
  assert.match(google.errores[0] ?? '', /No hay una convocatoria en BD_Calendario para esa preinscripción/)
})

test('si a la fila del piloto le falta una fecha, no envía el recordatorio con la fecha límite de la siguiente convocatoria', async () => {
  // Por ejemplo, alguien extiende el inicio del taller (P26) y lo escribe como texto: la app
  // no cuenta esa fila, y la siguiente que ve es la de abril.
  const [titulos = [], abril = [], piloto = []] = FILAS_DE_PRUEBA_BD_CALENDARIO
  const google = googleConUnaPreinscritaYCalendario([titulos, abril, [...piloto.slice(0, -1), '15 de febrero']])
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  enviarConFallas(google, contexto, 1)

  assert.deepEqual(google.correosEnviados, [])
  assert.match(google.errores[0] ?? '', /No hay una convocatoria en BD_Calendario para esa preinscripción/)
})

test('lee BD_Egresados una sola vez, aunque les toque a varios', async () => {
  // Tiene miles de filas con fórmulas, y Apps Script corta la ejecución a los 6 minutos.
  const google = googleConTresRecibos()
  const { openById } = google.globales.SpreadsheetApp
  let lecturas = 0
  google.globales.SpreadsheetApp.openById = (id) => ({
    getSheetByName(nombre) {
      if (nombre === 'BD_Egresados') lecturas += 1
      return openById(id).getSheetByName(nombre)
    },
  })
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  contexto.enviarRecordatorios()

  assert.equal(google.correosEnviados.length, 3)
  assert.equal(lecturas, 1)
})

test('si no se puede anotar en "Recordatorios", no envía el correo', async () => {
  // Cualquiera puede llamar a la función: sin la fila, cada llamada repetiría los correos.
  const google = googleConTresRecibos()
  // La hoja rechaza la fila (por ejemplo, está protegida) recién al aplicar los cambios.
  google.globales.SpreadsheetApp.flush = () => {
    if (google.filasDeRecordatorios.length > 1) throw new Error('La pestaña está protegida.')
  }
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  enviarConFallas(google, contexto, 3)

  assert.deepEqual(google.correosEnviados, [])
  assert.match(google.errores[0] ?? '', /La pestaña está protegida/)
})

test('si un recordatorio no sale y tampoco se puede borrar su fila, registra qué fila hay que vaciar a mano', async () => {
  // Con la fila puesta, ese egresado ya no recibiría su recordatorio.
  const google = googleConUnaPreinscritaYCalendario([...FILAS_DE_PRUEBA_BD_CALENDARIO])
  google.filasDeRecordatorios.push(['00000009', 'T2.1', enLaManana('2026-12-26')])
  google.globales.MailApp.sendEmail = () => {
    throw new Error('Service invoked too many times for one day: email.')
  }
  const id = google.propiedades.getProperty('ID_BD_INSCRIPCIONES') ?? ''
  const pestana = google.globales.SpreadsheetApp.openById(id).getSheetByName('Recordatorios')
  assert.ok(pestana)
  // El registro no lleva direcciones, aunque Google ponga una en su error.
  pestana.deleteRows = () => {
    throw new Error('La cuenta duena@example.com no puede editar esta pestaña.')
  }
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  enviarConFallas(google, contexto, 1)

  assert.deepEqual(google.errores.slice(0, -1), [
    'Vacía a mano estas filas de "Recordatorios", o su correo no saldrá: 3. Error: La cuenta [correo] no puede editar esta pestaña.',
    'No se pudo enviar el recordatorio de pago de la fila 2 de "Preinscripciones". Error: Service invoked too many times for one day: email.',
  ])
})

test('cada correo sale con el candado puesto', async () => {
  const google = googleConTresRecibos()
  const { sendEmail } = google.globales.MailApp
  const conCandado: boolean[] = []
  google.globales.MailApp.sendEmail = (correo) => {
    conCandado.push(google.candado.tomado)
    return sendEmail(correo)
  }
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  contexto.enviarRecordatorios()

  assert.deepEqual(conCandado, [true, true, true])
})

test('no envía a quien ya subió su comprobante: en revisión, no válido o ya inscrito', async () => {
  const google = googleConTresRecibos()
  const subidoEl = new Date('2026-12-23T15:00:00Z')
  google.filasDeComprobantesDePago.push(
    ['00000000', 'B001-00000000', 'id-de-la-captura-0', subidoEl],
    ['00000001', 'B001-00000001', 'id-de-la-captura-1', subidoEl],
    ['00000002', 'B001-00000002', 'id-de-la-captura-2', subidoEl],
  )
  // La de 00000000 sigue en revisión.
  google.filasDeValidacionesDePago.push(
    ['00000001', 'id-de-la-captura-1', 'no válido', 'monto incompleto', subidoEl, 'pagos@example.com'],
    ['00000002', 'id-de-la-captura-2', 'válido', '', subidoEl, 'pagos@example.com'],
  )
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-28'))

  contexto.enviarRecordatorios()

  assert.deepEqual(google.correosEnviados, [])
})

// H14: los del final del plazo. El cierre del piloto es el miércoles 03/02/2027.
const VISPERA_DEL_CIERRE = enLaManana('2027-02-02')
const ULTIMO_DIA = enLaManana('2027-02-03')

test('la víspera del cierre envía T2.2 a quien tiene recibo y no subió comprobante, aunque lo haya recibido el día anterior', async () => {
  // Borrador B7 (Joel, 19/12, P35).
  const google = googleConTresPreinscritos()
  google.filasDeRecibos.push(reciboDe('00000000', '2027-02-01T17:00:00Z'))
  const contexto = await cargarPaquete(google.globales, VISPERA_DEL_CIERRE)

  contexto.enviarRecordatorios()

  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, 'egresada@example.com')
  assert.equal(correo?.subject, 'Mañana vence el plazo para pagar tu taller')
  assert.equal(
    correo?.body,
    [
      'Hola, Egresada de Prueba: mañana, miércoles 3 de febrero de 2027, vence el plazo para pagar tu recibo y subir tu comprobante.',
      'Si no lo haces, tu preinscripción se anulará el jueves 4 de febrero de 2027.',
      'Subir mi comprobante: https://example.com/inscripcion',
      'Si tienes dudas, escríbenos por WhatsApp.',
      'WhatsApp: https://wa.me/51963896895',
      'Atentamente,\nTaller Trabajo de Investigación – USMP Virtual',
    ].join('\n\n'),
  )
  assert.ok(correo?.htmlBody.includes('href="https://example.com/inscripcion"'), correo?.htmlBody)
  assert.deepEqual(google.filasDeRecordatorios.slice(1), [['00000000', 'T2.2', VISPERA_DEL_CIERRE]])
})

test('la víspera del cierre envía T2.2 también a quien ya recibió T2.1', async () => {
  const google = googleConTresRecibos()
  const contextoDelT21 = await cargarPaquete(google.globales, enLaManana('2026-12-28'))
  contextoDelT21.enviarRecordatorios()
  google.correosEnviados.length = 0
  const contexto = await cargarPaquete(google.globales, VISPERA_DEL_CIERRE)

  contexto.enviarRecordatorios()

  assert.deepEqual(
    google.correosEnviados.map(({ subject }) => subject),
    Array(3).fill('Mañana vence el plazo para pagar tu taller'),
  )
})

// Las capturas de los tres: la de 00000000 no es válida, la última de 00000001 sigue en
// revisión (la primera no fue válida) y 00000002 ya está inscrita.
function googleConTresCapturas() {
  const google = googleConTresRecibos()
  const fecha = new Date('2027-01-20T15:00:00Z')
  google.filasDeComprobantesDePago.push(
    ['00000000', 'B001-00000000', 'captura-no-valida-de-0', fecha],
    ['00000001', 'B001-00000001', 'captura-no-valida-de-1', fecha],
    ['00000002', 'B001-00000002', 'captura-valida-de-2', fecha],
    ['00000001', 'B001-00000001', 'captura-en-revision-de-1', fecha],
  )
  google.filasDeValidacionesDePago.push(
    ['00000000', 'captura-no-valida-de-0', 'no válido', 'monto incompleto', fecha, 'pagos@example.com'],
    ['00000001', 'captura-no-valida-de-1', 'no válido', 'monto incompleto', fecha, 'pagos@example.com'],
    ['00000002', 'captura-valida-de-2', 'válido', '', fecha, 'pagos@example.com'],
  )
  return google
}

test('la víspera del cierre envía T2.2 a quien tiene una captura no válida, y no a quien subió otra que sigue en revisión ni al inscrito', async () => {
  const google = googleConTresCapturas()
  const contexto = await cargarPaquete(google.globales, VISPERA_DEL_CIERRE)

  contexto.enviarRecordatorios()

  assert.deepEqual(google.filasDeRecordatorios.slice(1), [['00000000', 'T2.2', VISPERA_DEL_CIERRE]])
  assert.equal(google.correosEnviados.length, 1)
})

test('el día del cierre envía T2.3 a las mismas personas, aunque hayan recibido T2.2', async () => {
  // Borrador B8 (Joel, 19/12, P35).
  const google = googleConTresCapturas()
  const laVispera = await cargarPaquete(google.globales, VISPERA_DEL_CIERRE)
  laVispera.enviarRecordatorios()
  const contexto = await cargarPaquete(google.globales, ULTIMO_DIA)

  contexto.enviarRecordatorios()

  assert.deepEqual(google.filasDeRecordatorios.slice(1), [
    ['00000000', 'T2.2', VISPERA_DEL_CIERRE],
    ['00000000', 'T2.3', ULTIMO_DIA],
  ])
  assert.equal(google.correosEnviados.length, 2)
  const correo = google.correosEnviados[1]
  assert.equal(correo?.to, 'egresada@example.com')
  assert.equal(correo?.subject, 'Hoy vence el plazo para pagar tu taller')
  assert.equal(
    correo?.body,
    [
      'Hola, Egresada de Prueba: hoy, hasta las 11:59 p. m., puedes pagar y subir tu comprobante.',
      'Mañana se anulan las preinscripciones sin pago.',
      'Subir mi comprobante: https://example.com/inscripcion',
      'Si tienes dudas, escríbenos por WhatsApp.',
      'WhatsApp: https://wa.me/51963896895',
      'Atentamente,\nTaller Trabajo de Investigación – USMP Virtual',
    ].join('\n\n'),
  )
})

test('cada recordatorio del cierre sale una sola vez por egresado, y al día siguiente del cierre ninguno', async () => {
  const google = googleConTresRecibos()

  for (const [dia, enviadosHastaHoy] of [
    [VISPERA_DEL_CIERRE, 3],
    [ULTIMO_DIA, 6],
    [enLaManana('2027-02-04'), 6],
  ] as const) {
    const contexto = await cargarPaquete(google.globales, dia)
    contexto.enviarRecordatorios()
    contexto.enviarRecordatorios()
    assert.equal(google.correosEnviados.length, enviadosHastaHoy, dia.toISOString())
  }
})

test('si el cierre se mueve en BD_Calendario después de enviar T2.2 y T2.3, salen otra vez con la fecha nueva', async () => {
  // Joel (31/12): el cierre de pagos del 03/02/2027 está en evaluación.
  const [titulos = [], abril = [], piloto = []] = FILAS_DE_PRUEBA_BD_CALENDARIO
  const calendario = [titulos, abril, piloto]
  const google = googleConUnaPreinscritaYCalendario(calendario)
  const enviarEl = async (dia: string) => {
    const contexto = await cargarPaquete(google.globales, enLaManana(dia))
    contexto.enviarRecordatorios()
    contexto.enviarRecordatorios()
  }
  // T2.1, T2.2 y T2.3.
  for (const dia of ['2026-12-28', '2027-02-02', '2027-02-03']) await enviarEl(dia)
  assert.equal(google.correosEnviados.length, 3)
  google.correosEnviados.length = 0
  const medianoche = (dia: string) => new Date(`${dia}T00:00:00-05:00`)
  calendario[2] = ['Piloto', piloto[1], medianoche('2027-02-17'), medianoche('2027-02-18'), medianoche('2027-02-22')]

  await enviarEl('2027-02-15')
  assert.equal(google.correosEnviados.length, 0)
  await enviarEl('2027-02-16')
  await enviarEl('2027-02-17')

  assert.deepEqual(
    google.correosEnviados.map(({ subject }) => subject),
    ['Mañana vence el plazo para pagar tu taller', 'Hoy vence el plazo para pagar tu taller'],
  )
  assert.match(google.correosEnviados[0]?.body ?? '', /mañana, miércoles 17 de febrero de 2027, vence/)
})

test('si tras una captura no válida el egresado sube otra mientras salen los demás, ya no recibe T2.2', async () => {
  const google = googleConTresRecibos()
  const { candado, filasDeComprobantesDePago, filasDeValidacionesDePago } = google
  const { waitLock } = candado
  const fecha = new Date('2027-01-20T15:00:00Z')
  filasDeComprobantesDePago.push(['00000000', 'B001-00000000', 'captura-no-valida', fecha])
  filasDeValidacionesDePago.push(
    ['00000000', 'captura-no-valida', 'no válido', 'monto incompleto', fecha, 'pagos@example.com'],
  )
  // La sube mientras la app espera el candado del primer correo (00000001).
  candado.waitLock = (espera: number) => {
    candado.waitLock = waitLock
    filasDeComprobantesDePago.push(['00000000', 'B001-00000000', 'otra-captura', VISPERA_DEL_CIERRE])
    waitLock(espera)
  }
  const contexto = await cargarPaquete(google.globales, VISPERA_DEL_CIERRE)

  contexto.enviarRecordatorios()

  assert.deepEqual(
    google.filasDeRecordatorios.slice(1).map(([documento]) => documento),
    ['00000001', '00000002'],
  )
})
