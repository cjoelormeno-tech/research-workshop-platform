// H13: el activador diario de Apps Script llama a enviarResumenDeAbandonos cada mañana.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  FILAS_DE_PRUEBA_BD_CALENDARIO,
  FILAS_DE_PRUEBA_BD_EGRESADOS,
  googleEnMemoria,
} from '../test/dobles-de-google.ts'
import { cargarPaquete } from '../test/paquete.ts'

// Entre las 8 y las 9 de la mañana, cuando corre el activador.
const enLaManana = (dia: string) => new Date(`${dia}T08:30:00-05:00`)
const LUNES = new Date('2026-12-28T08:00:00-05:00')
const EL_MIERCOLES = enLaManana('2026-12-30')

// Los asesores usan el correo de la universidad (Joel, 30/12, pregunta 54).
const CORREO_DE_LA_ASESORA = 'asesora.ficticia@usmpvirtual.edu.pe'
const CORREO_DEL_ASESOR = 'asesor.ficticio@usmpvirtual.edu.pe'

// Cualquiera puede llamar a la función desde el navegador: el error no lleva ningún detalle.
const ERROR_SIN_DETALLE = {
  message: 'El resumen de abandonos no salió completo. Revisa el registro de ejecuciones.',
}

// La egresada de prueba (00000000) y, si hacen falta, otros: su documento y sus nombres.
function googleConAsesores(...otrosEgresados: [documento: string, nombres: string][]) {
  const [titulos = [], egresada = []] = FILAS_DE_PRUEBA_BD_EGRESADOS
  const google = googleEnMemoria([
    titulos,
    egresada,
    ...otrosEgresados.map(([documento, nombres]) => [documento, egresada[1], nombres, ...egresada.slice(3)]),
  ])
  google.filasDeAsesores.push(
    ['Asesora Ficticia', CORREO_DE_LA_ASESORA],
    ['Asesor Ficticio', CORREO_DEL_ASESOR],
  )
  return google
}

// La pestaña "Abandonos avisados", para hacer fallar lo que la app hace en ella.
function pestanaDeAvisados(google: ReturnType<typeof googleEnMemoria>) {
  const id = google.propiedades.getProperty('ID_BD_INSCRIPCIONES') ?? ''
  const pestana = google.globales.SpreadsheetApp.openById(id).getSheetByName('Abandonos avisados')
  assert.ok(pestana)
  return pestana
}

// Por los nombres de cada egresado del resumen, el paso en que se quedó.
function pasosDelResumen(cuerpo = ''): Record<string, string> {
  const pasos = cuerpo.matchAll(/^(.+) Ficticia Inventada\n.*\nSe quedó en: (.+)$/gm)
  return Object.fromEntries([...pasos].map(([, nombres, paso]) => [nombres, paso]))
}

test('el activador llama a enviarResumenDeAbandonos, que envía a los asesores de Ventas el nombre, el celular, el paso y desde cuándo de quien lleva más de 48 horas en el mismo paso, sin su documento', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES])
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  contexto.enviarResumenDeAbandonos()

  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, `${CORREO_DE_LA_ASESORA},${CORREO_DEL_ASESOR}`)
  assert.equal(correo?.subject, 'Inscripciones a medias del Taller Trabajo de Investigación')
  assert.equal(
    correo?.body,
    [
      'Estos egresados llevan más de 48 horas en el mismo paso de su inscripción. Escríbeles por WhatsApp para ayudarlos a continuar.',
      'Cada egresado aparece una sola vez por paso: mañana no se repite.',
      'Antes de hablar de pagos o deudas, confirma que hablas con el egresado. No reenvíes esta lista: tiene datos personales.',
      [
        'Egresada de Prueba Ficticia Inventada',
        'Celular: 900000000',
        'Se quedó en: Confirmar sus datos y aceptar la declaración jurada',
        'Desde: lunes 28 de diciembre de 2026',
      ].join('\n'),
      'Atentamente,\nTaller Trabajo de Investigación – USMP Virtual',
    ].join('\n\n'),
  )
  for (const dato of [
    'Egresada de Prueba Ficticia Inventada',
    '900000000',
    'Confirmar sus datos y aceptar la declaración jurada',
    'lunes 28 de diciembre de 2026',
  ]) {
    assert.ok(correo?.htmlBody.includes(`>${dato}</td>`), correo?.htmlBody)
  }
  // Ni su documento (el celular ficticio, 900000000, lo contiene) ni su fecha de nacimiento.
  assert.doesNotMatch(`${correo?.subject}${correo?.body}${correo?.htmlBody}`, /(?<!9)00000000|1990/)
})

test('el resumen dice en qué paso se quedó cada egresado, según lo anotado en cada pestaña, y no lleva a quien espera a Pagos ni al inscrito', async () => {
  const google = googleConAsesores(
    ['00000001', 'Con DJ'],
    ['00000002', 'Con Archivos'],
    ['00000003', 'Con Recibo'],
    ['00000004', 'Con Rechazo'],
    ['00000005', 'Con Deuda'],
    ['00000006', 'Sin Recibo'],
    ['00000007', 'En Revisión'],
    ['00000008', 'Con Inscripción'],
  )
  google.filasDeIngresos.push(['00000000', LUNES], ['00000001', LUNES])
  google.filasDeDeclaraciones.push(['00000001', LUNES], ['00000002', LUNES])
  google.filasDeDocumentosSubidos.push(
    ['00000001', 'Firma', 'id-de-una-firma', LUNES],
    ['00000002', 'Documento de identidad', 'id-de-un-documento', LUNES],
    ['00000002', 'Firma', 'id-de-otra-firma', LUNES],
  )
  for (const documento of ['00000003', '00000004', '00000005', '00000006', '00000007', '00000008']) {
    google.filasDePreinscripciones.push([documento, LUNES, 'Boleta', '', '', ''])
  }
  for (const documento of ['00000003', '00000004', '00000007', '00000008']) {
    google.filasDeRecibos.push([documento, 'B001-1', 'id-de-un-recibo', LUNES, 'pagos@example.com'])
  }
  for (const documento of ['00000004', '00000007', '00000008']) {
    google.filasDeComprobantesDePago.push([documento, 'B001-1', `captura-de-${documento}`, LUNES])
  }
  google.filasDeValidacionesDePago.push(
    ['00000004', 'captura-de-00000004', 'no válido', 'archivo ilegible', LUNES, 'pagos@example.com'],
    ['00000008', 'captura-de-00000008', 'válido', '', LUNES, 'pagos@example.com'],
  )
  google.filasDeDeudas.push(['00000005', 'con deuda', 'id-de-la-captura-de-la-deuda', LUNES, 'pagos@example.com'])
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  contexto.enviarResumenDeAbandonos()

  assert.equal(google.correosEnviados.length, 1)
  assert.deepEqual(pasosDelResumen(google.correosEnviados[0]?.body), {
    'Egresada de Prueba': 'Confirmar sus datos y aceptar la declaración jurada',
    'Con DJ': 'Subir su documento de identidad y su firma',
    'Con Archivos': 'Confirmar su preinscripción',
    'Con Recibo': 'Pagar y subir su comprobante',
    'Con Rechazo': 'Subir otra captura de su pago',
    'Con Deuda': 'Regularizar su deuda con la USMP',
  })
  // Joel (19/12, P17): la deuda va sin el monto ni la captura.
  assert.doesNotMatch(google.correosEnviados[0]?.htmlBody ?? '', /id-de-la-captura/)
  assert.equal(google.correosEnviados[0]?.attachments, undefined)
})

test('no repite al mismo egresado por el mismo paso, y sí lo avisa si se queda en otro', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES])
  const enviarEl = async (ahora: Date) =>
    (await cargarPaquete(google.globales, ahora)).enviarResumenDeAbandonos()

  await enviarEl(EL_MIERCOLES)
  await enviarEl(enLaManana('2026-12-31'))

  assert.equal(google.correosEnviados.length, 1)
  const [, avisado] = google.filasDeAbandonosAvisados
  assert.deepEqual(avisado, [
    '00000000',
    'Confirmar sus datos y aceptar la declaración jurada',
    EL_MIERCOLES,
  ])

  google.filasDeDeclaraciones.push(['00000000', enLaManana('2026-12-31')])
  await enviarEl(enLaManana('2027-01-04'))

  assert.equal(google.correosEnviados.length, 2)
  assert.deepEqual(pasosDelResumen(google.correosEnviados[1]?.body), {
    'Egresada de Prueba': 'Subir su documento de identidad y su firma',
  })
})

test('si repitió un paso al volver a entrar, cuenta desde la primera vez', async () => {
  const google = googleConAsesores(['00000001', 'Con Archivos'])
  const martes = enLaManana('2026-12-29')
  google.filasDeIngresos.push(['00000000', LUNES], ['00000000', martes])
  google.filasDeDeclaraciones.push(['00000001', LUNES], ['00000001', martes])
  for (const fecha of [LUNES, martes]) {
    google.filasDeDocumentosSubidos.push(
      ['00000001', 'Documento de identidad', 'id-de-un-documento', fecha],
      ['00000001', 'Firma', 'id-de-una-firma', fecha],
    )
  }
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  contexto.enviarResumenDeAbandonos()

  assert.deepEqual(pasosDelResumen(google.correosEnviados[0]?.body), {
    'Egresada de Prueba': 'Confirmar sus datos y aceptar la declaración jurada',
    'Con Archivos': 'Confirmar su preinscripción',
  })
})

test('no envía nada después del cierre, ni cuenta lo de una convocatoria anterior', async () => {
  // La egresada de prueba dejó a medias el piloto y vuelve a entrar en la de abril.
  const google = googleConAsesores(['00000001', 'Con Recibo Del Piloto'])
  const enElPiloto = enLaManana('2027-02-01')
  const confirmarSusDatos = 'Confirmar sus datos y aceptar la declaración jurada'
  google.filasDeIngresos.push(['00000000', enElPiloto])
  google.filasDeDeclaraciones.push(['00000000', enElPiloto])
  google.filasDeAbandonosAvisados.push(['00000000', confirmarSusDatos, enElPiloto])
  google.filasDePreinscripciones.push(['00000001', enElPiloto, 'Boleta', '', '', ''])
  google.filasDeRecibos.push(['00000001', 'B001-1', 'id-de-un-recibo', enElPiloto, 'pagos@example.com'])
  const enviarEl = async (dia: string) =>
    (await cargarPaquete(google.globales, enLaManana(dia))).enviarResumenDeAbandonos()

  await enviarEl('2027-02-04')
  await enviarEl('2027-04-08')

  assert.equal(google.correosEnviados.length, 0)

  google.filasDeIngresos.push(['00000000', enLaManana('2027-04-05')])
  await enviarEl('2027-04-08')

  assert.equal(google.correosEnviados.length, 1)
  assert.deepEqual(pasosDelResumen(google.correosEnviados[0]?.body), {
    'Egresada de Prueba': confirmarSusDatos,
  })
})

test('si BD_Calendario ya no tiene convocatorias, no envía nada', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', enLaManana('2027-04-28')])
  const contexto = await cargarPaquete(google.globales, enLaManana('2027-05-03'))

  contexto.enviarResumenDeAbandonos()

  assert.deepEqual(google.correosEnviados, [])
})

test('antes de las 8 a. m. y desde las 12 del mediodía de Lima no envía nada, aunque alguien llame a la función', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES])
  const enviarALas = async (hora: string) => {
    const contexto = await cargarPaquete(google.globales, new Date(`2026-12-31T${hora}-05:00`))
    contexto.enviarResumenDeAbandonos()
  }

  for (const hora of ['00:30:00', '07:59:59', '12:00:00', '20:00:00']) await enviarALas(hora)
  assert.equal(google.correosEnviados.length, 0)

  await enviarALas('11:59:59')
  assert.equal(google.correosEnviados.length, 1)
})

test('si no hay ningún asesor con correo, no anota el aviso y termina con error', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES])
  // Joel borró a los asesores que rotaron y dejó una fila a medio llenar.
  google.filasDeAsesores.splice(1, 2, ['Asesora Ficticia', ' '])
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.match(google.errores.join('\n'), /Asesores de ventas.*ningún correo/)
  assert.equal(google.correosEnviados.length, 0)
  assert.equal(google.filasDeAbandonosAvisados.length, 1, 'solo los títulos')

  google.filasDeAsesores.push(['Asesor Ficticio', ` ${CORREO_DEL_ASESOR} `])
  contexto.enviarResumenDeAbandonos()

  assert.equal(google.correosEnviados[0]?.to, CORREO_DEL_ASESOR)
})

test('un correo mal escrito en "Asesores de ventas" no detiene a los demás asesores: se registra su fila y termina con error', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES])
  google.filasDeAsesores.push(
    ['Dos En Una Celda', `${CORREO_DE_LA_ASESORA}; ${CORREO_DEL_ASESOR}`],
    ['Sin Correo Todavía', ''],
    ['Sin Dominio', 'asesora'],
  )
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.equal(google.correosEnviados[0]?.to, `${CORREO_DE_LA_ASESORA},${CORREO_DEL_ASESOR}`)
  assert.equal(google.filasDeAbandonosAvisados.length, 2, 'los títulos y la egresada avisada')
  assert.deepEqual(google.errores, [
    'El resumen de abandonos no salió completo. Error: Correos de "Asesores de ventas" mal escritos o que no son @usmpvirtual.edu.pe, en las filas: 4, 6.',
  ])
})

test('un correo de "Asesores de ventas" que no es @usmpvirtual.edu.pe no recibe el resumen: se registra su fila y termina con error', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES])
  google.filasDeAsesores.splice(
    1,
    2,
    ['Otro Dominio', 'asesora.ficticia@example.com'],
    ['Dominio Mal Escrito', 'asesora.ficticia@usmpvirtual.edu.pe.example.com'],
    ['Parecido', 'asesora.ficticia@otra-usmpvirtual.edu.pe'],
    ['Con Mayúsculas', 'Asesor.Ficticio@USMPvirtual.edu.pe'],
  )
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.equal(google.correosEnviados[0]?.to, 'Asesor.Ficticio@USMPvirtual.edu.pe')
  assert.deepEqual(google.errores, [
    'El resumen de abandonos no salió completo. Error: Correos de "Asesores de ventas" mal escritos o que no son @usmpvirtual.edu.pe, en las filas: 2, 3, 4.',
  ])
})

test('si el correo falla, borra lo anotado, lo registra sin datos personales y termina con error', async () => {
  const google = googleConAsesores(['00000001', 'Con DJ'])
  google.filasDeIngresos.push(['00000000', LUNES], ['00000001', LUNES])
  const avisadoAntes = ['00000009', 'Confirmar su preinscripción', enLaManana('2026-12-29')]
  google.filasDeAbandonosAvisados.push(avisadoAntes)
  const { sendEmail } = google.globales.MailApp
  google.globales.MailApp.sendEmail = () => {
    throw new Error(`Invalid email: ${CORREO_DE_LA_ASESORA}`)
  }
  const enviarEl = async (ahora: Date) =>
    (await cargarPaquete(google.globales, ahora)).enviarResumenDeAbandonos()

  await assert.rejects(enviarEl(EL_MIERCOLES), ERROR_SIN_DETALLE)

  assert.deepEqual(google.filasDeAbandonosAvisados.slice(1), [avisadoAntes])
  assert.deepEqual(google.errores, [
    'El resumen de abandonos no salió completo. Error: Invalid email: [correo]',
  ])

  google.globales.MailApp.sendEmail = sendEmail
  await enviarEl(enLaManana('2026-12-31'))
  assert.equal(google.correosEnviados.length, 1, 'sale a la mañana siguiente')
})

test('si no se puede anotar a alguno en "Abandonos avisados", no envía el correo ni deja anotado a nadie', async () => {
  const google = googleConAsesores(['00000001', 'Con DJ'])
  google.filasDeIngresos.push(['00000000', LUNES], ['00000001', LUNES])
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)
  const { SpreadsheetApp } = google.globales
  const flush = SpreadsheetApp.flush
  // Sheets rechaza las filas recién al aplicar los cambios.
  SpreadsheetApp.flush = () => {
    SpreadsheetApp.flush = flush
    throw new Error('Service Spreadsheets failed')
  }

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.equal(google.correosEnviados.length, 0)
  assert.equal(google.filasDeAbandonosAvisados.length, 1, 'solo los títulos')
})

test('si falla la segunda fila de "Abandonos avisados", borra la primera y no envía el correo', async () => {
  const google = googleConAsesores(['00000001', 'Con DJ'])
  google.filasDeIngresos.push(['00000000', LUNES], ['00000001', LUNES])
  const pestana = pestanaDeAvisados(google)
  const { appendRow } = pestana
  pestana.appendRow = (fila) => {
    if (google.filasDeAbandonosAvisados.length === 2) throw new Error('Service Spreadsheets failed')
    return appendRow?.(fila)
  }
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.equal(google.correosEnviados.length, 0)
  assert.equal(google.filasDeAbandonosAvisados.length, 1, 'solo los títulos')
})

test('si tampoco se puede borrar lo anotado, registra qué filas hay que vaciar a mano', async () => {
  const google = googleConAsesores(['00000001', 'Con DJ'])
  google.filasDeIngresos.push(['00000000', LUNES], ['00000001', LUNES])
  google.filasDeAbandonosAvisados.push(['00000009', 'Confirmar su preinscripción', enLaManana('2026-12-29')])
  google.globales.MailApp.sendEmail = () => {
    throw new Error('Service invoked too many times for one day: email.')
  }
  pestanaDeAvisados(google).deleteRows = () => {
    throw new Error('Service Spreadsheets failed')
  }
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.deepEqual(google.errores, [
    'Vacía a mano estas filas de "Abandonos avisados", o su correo no saldrá: 3, 4. Error: Service Spreadsheets failed',
    'El resumen de abandonos no salió completo. Error: Service invoked too many times for one day: email.',
  ])
})

test('si Sheets rechaza el borrado recién al aplicar los cambios, también registra qué filas hay que vaciar', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES])
  google.globales.MailApp.sendEmail = () => {
    throw new Error('Service invoked too many times for one day: email.')
  }
  const { SpreadsheetApp } = google.globales
  const { flush } = SpreadsheetApp
  pestanaDeAvisados(google).deleteRows = () => {
    SpreadsheetApp.flush = () => {
      SpreadsheetApp.flush = flush
      throw new Error('Service Spreadsheets failed')
    }
  }
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.deepEqual(google.errores, [
    'Vacía a mano estas filas de "Abandonos avisados", o su correo no saldrá: 2. Error: Service Spreadsheets failed',
    'El resumen de abandonos no salió completo. Error: Service invoked too many times for one day: email.',
  ])
})

test('si no se puede anotar ni borrar, solo pide vaciar las filas que se llegaron a anotar', async () => {
  // Las demás pueden ser, más tarde, de otros egresados.
  const pideVaciar: Record<string, RegExp[]> = { 0: [], 1: [/^Vacía a mano .*: 2\. / ] }
  for (const [seAnotan, esperados] of Object.entries(pideVaciar)) {
    const google = googleConAsesores(['00000001', 'Con DJ'])
    google.filasDeIngresos.push(['00000000', LUNES], ['00000001', LUNES])
    const pestana = pestanaDeAvisados(google)
    const { appendRow } = pestana
    pestana.appendRow = (fila) => {
      if (google.filasDeAbandonosAvisados.length <= Number(seAnotan)) return appendRow?.(fila)
      // Desde aquí, Sheets no responde.
      pestana.getLastRow = () => {
        throw new Error('Service Spreadsheets failed')
      }
      throw new Error('Service Spreadsheets failed')
    }
    const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

    assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

    const avisos = google.errores.slice(0, -1)
    assert.equal(avisos.length, esperados.length, `con ${seAnotan} anotadas: ${avisos.join('\n')}`)
    for (const [i, esperado] of esperados.entries()) assert.match(avisos[i] ?? '', esperado)
  }
})

test('sale un solo resumen por día, aunque alguien llame a la función varias veces', async () => {
  const google = googleConAsesores(['00000001', 'Con DJ'])
  // El segundo cumple las 48 horas cuando el resumen del miércoles ya salió.
  google.filasDeIngresos.push(['00000000', LUNES], ['00000001', enLaManana('2026-12-28')])
  const enviarEl = async (ahora: string) =>
    (await cargarPaquete(google.globales, new Date(ahora))).enviarResumenDeAbandonos()

  await enviarEl('2026-12-30T08:30:00-05:00')
  await enviarEl('2026-12-30T09:00:00-05:00')
  assert.equal(google.correosEnviados.length, 1)

  await enviarEl('2026-12-31T08:30:00-05:00')
  assert.equal(google.correosEnviados.length, 2)
  assert.deepEqual(Object.keys(pasosDelResumen(google.correosEnviados[1]?.body)), ['Con DJ'])
})

test('si otra ejecución envió el resumen mientras esta esperaba el candado, no envía otro, y el correo sale con el candado puesto', async () => {
  const google = googleConAsesores(['00000001', 'Con DJ'])
  google.filasDeIngresos.push(['00000000', LUNES], ['00000001', LUNES])
  const { candado } = google
  const { sendEmail } = google.globales.MailApp
  const conCandado: boolean[] = []
  google.globales.MailApp.sendEmail = (correo) => {
    conCandado.push(candado.tomado)
    return sendEmail(correo)
  }
  const esta = await cargarPaquete(google.globales, EL_MIERCOLES)
  const laOtra = await cargarPaquete(google.globales, EL_MIERCOLES)
  const { waitLock } = candado
  candado.waitLock = (espera: number) => {
    candado.waitLock = waitLock
    laOtra.enviarResumenDeAbandonos()
    waitLock(espera)
  }

  esta.enviarResumenDeAbandonos()

  assert.deepEqual(conCandado, [true])
  assert.equal(google.filasDeAbandonosAvisados.length, 3, 'los títulos y los dos egresados')
  assert.equal(candado.tomado, false, 'suelta el candado al terminar')
})

test('una fecha dañada o un egresado que ya no está en BD_Egresados no detienen a los demás, y termina con error', async () => {
  const google = googleConAsesores(
    ['00000001', 'Con Fecha Dañada'],
    ['00000003', 'Sin Recibo'],
    ['00000004', 'Sin Recibo Ni Fecha'],
  )
  google.filasDeIngresos.push(['00000000', LUNES], ['00000002', LUNES])
  google.filasDeDeclaraciones.push(['00000001', 'ayer'])
  // Están preinscritos, aunque no se pueda leer desde cuándo: esperan su recibo.
  for (const [documento, fecha] of [['00000003', 'ayer'], ['00000004', '']]) {
    google.filasDeDocumentosSubidos.push(
      [documento, 'Documento de identidad', 'id-de-un-documento', LUNES],
      [documento, 'Firma', 'id-de-una-firma', LUNES],
    )
    google.filasDeDeclaraciones.push([documento, LUNES])
    google.filasDePreinscripciones.push([documento, fecha, 'Boleta', '', '', ''])
  }
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.equal(google.correosEnviados.length, 1)
  assert.deepEqual(Object.keys(pasosDelResumen(google.correosEnviados[0]?.body)), ['Egresada de Prueba'])
  assert.equal(google.errores.length, 3, 'uno por egresado y el total')
  assert.match(google.errores[2] ?? '', /Egresados que no se pudieron revisar: 2\./)
  assert.match(google.errores.join('\n'), /fecha dañada.*"Subir su documento de identidad y su firma"/)
  assert.doesNotMatch(google.errores.join('\n'), /0000000/)
})

test('el error que ve quien llama a la función no dice nada de las hojas: el detalle queda en el registro', async () => {
  const google = googleConAsesores()
  google.globales.SpreadsheetApp.openById = (id: string) => {
    throw new Error(`Service Spreadsheets failed while accessing document with id ${id}.`)
  }
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.match(google.errores.join('\n'), /accessing document with id/)
})

test('a quien ya se avisó no se le busca en BD_Egresados: si salió de ahí, no hay error', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES], ['00000002', LUNES])
  google.filasDeAbandonosAvisados.push([
    '00000002',
    'Confirmar sus datos y aceptar la declaración jurada',
    enLaManana('2026-12-30'),
  ])
  const contexto = await cargarPaquete(google.globales, enLaManana('2026-12-31'))

  contexto.enviarResumenDeAbandonos()

  assert.equal(google.correosEnviados.length, 1)
  assert.deepEqual(google.errores, [])
})

test('una fila vaciada a mano no cuenta como una fecha dañada', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['', ''], ['00000000', LUNES])
  google.filasDeAbandonosAvisados.push(['', '', ''])
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  contexto.enviarResumenDeAbandonos()

  assert.equal(google.correosEnviados.length, 1)
  assert.deepEqual(google.errores, [])
})

test('con las inscripciones abiertas, si BD_Calendario no tiene la convocatoria, termina con error', async () => {
  const [titulos = [], abril = [], piloto = []] = FILAS_DE_PRUEBA_BD_CALENDARIO
  // Alguien escribió como texto el inicio del taller del piloto: esa fila ya no cuenta.
  const pilotoDañado = [...piloto.slice(0, 4), '08/02/2027']
  for (const calendario of [[titulos, abril, pilotoDañado], [titulos, pilotoDañado]]) {
    const google = googleEnMemoria(undefined, undefined, calendario)
    google.filasDeIngresos.push(['00000000', LUNES])
    const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

    assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

    assert.match(google.errores.join('\n'), /BD_Calendario no tiene la convocatoria abierta/)
  }
})

test('si el cierre se movió y la fila de la convocatoria abierta tiene una fecha mal escrita, termina con error', async () => {
  const [titulos = [], , piloto = []] = FILAS_DE_PRUEBA_BD_CALENDARIO
  const nuevoCierre = new Date('2027-02-17T00:00:00-05:00')
  const pilotoDañado = [...piloto.slice(0, 2), nuevoCierre, '18/02/2027', piloto[4]]
  const google = googleEnMemoria(undefined, undefined, [titulos, pilotoDañado])
  const contexto = await cargarPaquete(google.globales, enLaManana('2027-02-10'))

  assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

  assert.match(google.errores.join('\n'), /BD_Calendario no tiene la convocatoria abierta/)
})

test('si el inicio o el cierre de la convocatoria abierta tiene el año equivocado, termina con error', async () => {
  const [titulos = [], , piloto = []] = FILAS_DE_PRUEBA_BD_CALENDARIO
  const [nombre, inicio, , ...lasDemas] = piloto
  const inicioUnAñoDespues = new Date('2027-12-21T00:00:00-05:00')
  const cierreUnAñoAntes = new Date('2026-02-03T00:00:00-05:00')
  for (const fila of [
    [nombre, inicioUnAñoDespues, piloto[2], ...lasDemas],
    [nombre, inicio, cierreUnAñoAntes, ...lasDemas],
  ]) {
    const google = googleEnMemoria(undefined, undefined, [titulos, fila])
    const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

    assert.throws(() => contexto.enviarResumenDeAbandonos(), ERROR_SIN_DETALLE)

    assert.match(google.errores.join('\n'), /BD_Calendario no tiene la convocatoria abierta/)
  }
})

test('una convocatoria que aún no abre y a la que le faltan fechas no es un error', async () => {
  const deJunioALlenar = ['De junio', new Date('2027-06-01T00:00:00-05:00'), '', '', '']
  const calendario = [...FILAS_DE_PRUEBA_BD_CALENDARIO, deJunioALlenar]
  const google = googleEnMemoria(undefined, undefined, calendario)
  const contexto = await cargarPaquete(google.globales, enLaManana('2027-05-03'))

  contexto.enviarResumenDeAbandonos()

  assert.deepEqual(google.correosEnviados, [])
  assert.deepEqual(google.errores, [])
})

test('una fila incompleta de una convocatoria que ya cerró no es un error', async () => {
  const [titulos = [], abril = [], piloto = []] = FILAS_DE_PRUEBA_BD_CALENDARIO
  const pilotoConUnaNota = [...piloto.slice(0, 3), 'anulados', piloto[4]]
  const google = googleEnMemoria(undefined, undefined, [titulos, abril, pilotoConUnaNota])
  const contexto = await cargarPaquete(google.globales, enLaManana('2027-02-04'))

  contexto.enviarResumenDeAbandonos()

  assert.deepEqual(google.errores, [])
})

test('no envía el resumen si nadie lleva más de 48 horas en el mismo paso', async () => {
  const sinNadie = googleConAsesores()
  const conCuarentaYOchoHoras = googleConAsesores()
  conCuarentaYOchoHoras.filasDeIngresos.push(['00000000', enLaManana('2026-12-28')])

  for (const google of [sinNadie, conCuarentaYOchoHoras]) {
    const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)
    contexto.enviarResumenDeAbandonos()
    assert.deepEqual(google.correosEnviados, [])
  }
})
