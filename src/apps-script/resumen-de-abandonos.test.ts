// H13: el activador diario de Apps Script llama a enviarResumenDeAbandonos cada mañana.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { googleEnMemoria } from '../test/dobles-de-google.ts'
import { cargarPaquete } from '../test/paquete.ts'

// Entre las 8 y las 9 de la mañana, cuando corre el activador.
const enLaManana = (dia: string) => new Date(`${dia}T08:30:00-05:00`)
const LUNES = new Date('2026-12-28T08:00:00-05:00')
const EL_MIERCOLES = enLaManana('2026-12-30')

function googleConAsesores() {
  const google = googleEnMemoria()
  google.filasDeAsesores.push(
    ['Asesora Ficticia', 'asesora@example.com'],
    ['Asesor Ficticio', 'asesor@example.com'],
  )
  return google
}

test('el activador llama a enviarResumenDeAbandonos, que envía a los asesores de Ventas el nombre, el celular, el paso y desde cuándo de quien lleva más de 48 horas en el mismo paso, sin su documento', async () => {
  const google = googleConAsesores()
  google.filasDeIngresos.push(['00000000', LUNES])
  const contexto = await cargarPaquete(google.globales, EL_MIERCOLES)

  contexto.enviarResumenDeAbandonos()

  assert.equal(google.correosEnviados.length, 1)
  const [correo] = google.correosEnviados
  assert.equal(correo?.to, 'asesora@example.com,asesor@example.com')
  assert.equal(correo?.subject, 'Inscripciones a medias del Taller Trabajo de Investigación')
  assert.equal(
    correo?.body,
    [
      'Estos egresados llevan más de 48 horas en el mismo paso de su inscripción. Escríbeles por WhatsApp para ayudarlos a continuar.',
      'Cada egresado aparece una sola vez por paso: mañana no se repite.',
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
