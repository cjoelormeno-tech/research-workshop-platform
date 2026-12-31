import assert from 'node:assert/strict'
import { test } from 'node:test'

import { convocatoriaVigente } from './convocatoria-vigente.ts'
import type { Convocatoria } from './convocatoria-vigente.ts'

// Medianoche en Lima, como entrega Sheets las fechas de una hoja en America/Lima.
function enLima(dia: string): Date {
  return new Date(`${dia}T00:00:00-05:00`)
}

function convocatoriaQueCierraEl(cierre: string): Convocatoria {
  return {
    inicioDeInscripciones: enLima('2026-12-21'),
    cierreDeInscripciones: enLima(cierre),
    anulacionDeRecibos: enLima(cierre),
    inicioDelTaller: enLima(cierre),
  }
}

test('si el cierre se escribe con hora, la convocatoria cierra igual al terminar ese día', () => {
  const aLasOnceYMedia = new Date('2027-02-03T23:30:00-05:00')
  const piloto = { ...convocatoriaQueCierraEl('2027-02-03'), cierreDeInscripciones: aLasOnceYMedia }

  assert.equal(convocatoriaVigente([piloto], new Date('2027-02-03T23:59:00-05:00')), piloto)
  assert.equal(convocatoriaVigente([piloto], enLima('2027-02-04')), undefined)
})

test('elige la convocatoria más próxima cuyo cierre aún no pasó', () => {
  const piloto = convocatoriaQueCierraEl('2027-02-03')
  const deJunio = convocatoriaQueCierraEl('2027-06-30')
  const deAbril = convocatoriaQueCierraEl('2027-04-30')
  // En BD_Calendario las filas pueden estar en cualquier orden.
  const convocatorias = [deJunio, piloto, deAbril]

  assert.equal(convocatoriaVigente(convocatorias, new Date('2027-01-10T12:00:00-05:00')), piloto)
  // El día del cierre todavía cuenta, hasta la medianoche.
  assert.equal(convocatoriaVigente(convocatorias, new Date('2027-02-03T23:59:00-05:00')), piloto)
  assert.equal(convocatoriaVigente(convocatorias, enLima('2027-02-04')), deAbril)
  assert.equal(convocatoriaVigente(convocatorias, enLima('2027-07-01')), undefined)
})
