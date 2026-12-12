import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hojaEnMemoria } from '../test/dobles-de-google.ts'
import { leerConvocatorias } from './bd-calendario.ts'

// Medianoche en Lima, como entrega Sheets las fechas de una hoja en America/Lima.
function enLima(dia: string): Date {
  return new Date(`${dia}T00:00:00-05:00`)
}

test('lee las convocatorias de BD_Calendario por los títulos de sus columnas, y salta las filas sin sus cuatro fechas', () => {
  // Estructura aprobada por Joel (12/12): una fila por convocatoria. El orden de las
  // columnas no importa y puede haber otras, como el nombre de la convocatoria.
  const hoja = hojaEnMemoria([
    [
      'Convocatoria',
      'Inicio del taller',
      'Inicio de inscripciones y pagos',
      'Cierre de inscripciones y pagos',
      'Anulación de recibos',
    ],
    ['Piloto', enLima('2027-02-08'), enLima('2026-12-21'), enLima('2027-02-03'), enLima('2027-02-04')],
    ['Siguiente', '', enLima('2027-04-05'), enLima('2027-04-30'), ''],
    ['', '', '', '', ''],
  ])

  assert.deepEqual(leerConvocatorias(hoja), [
    {
      inicioDeInscripciones: enLima('2026-12-21'),
      cierreDeInscripciones: enLima('2027-02-03'),
      anulacionDeRecibos: enLima('2027-02-04'),
      inicioDelTaller: enLima('2027-02-08'),
    },
  ])
})
