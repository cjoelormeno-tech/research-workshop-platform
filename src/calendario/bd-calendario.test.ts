import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hojaEnMemoria } from '../test/dobles-de-google.ts'
import { leerCalendario } from './bd-calendario.ts'

// Medianoche en Lima, como entrega Sheets las fechas de una hoja en America/Lima.
function enLima(dia: string): Date {
  return new Date(`${dia}T00:00:00-05:00`)
}

test('avisa cuántas filas de BD_Calendario tienen fechas a medias, sin contar las filas sin fechas', () => {
  const avisos: string[] = []
  const hoja = hojaEnMemoria([
    [
      'Convocatoria',
      'Inicio de inscripciones y pagos',
      'Cierre de inscripciones y pagos',
      'Anulación de recibos',
      'Inicio del taller',
    ],
    ['Piloto', enLima('2026-12-21'), enLima('2027-02-03'), enLima('2027-02-04'), enLima('2027-02-08')],
    // Fechas escritas como texto: Sheets no las reconoce como fechas.
    ['De abril', '05/04/2027', '30/04/2027', '01/05/2027', '10/05/2027'],
    ['De junio', enLima('2027-06-01'), '', '', ''],
    // Una convocatoria en borrador, todavía sin fechas: no es un error.
    ['De agosto', '', '', '', ''],
  ])

  leerCalendario(hoja, (aviso) => avisos.push(aviso))

  assert.deepEqual(avisos, [
    'Filas de BD_Calendario con fechas incompletas, escritas como texto o con el cierre antes ' +
      'del inicio: 2. No cuentan para la app, la landing ni los correos; revisa sus cuatro fechas.',
  ])
})

test('una fila con el cierre antes del inicio no es una convocatoria, y lo avisa', () => {
  const avisos: string[] = []
  const hoja = hojaEnMemoria([
    [
      'Inicio de inscripciones y pagos',
      'Cierre de inscripciones y pagos',
      'Anulación de recibos',
      'Inicio del taller',
    ],
    // El año del cierre debía ser 2027.
    [enLima('2026-12-21'), enLima('2026-02-17'), enLima('2027-02-18'), enLima('2027-02-22')],
  ])

  const { convocatorias } = leerCalendario(hoja, (aviso) => avisos.push(aviso))

  assert.deepEqual(convocatorias, [])
  assert.equal(avisos.length, 1)
})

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

  assert.deepEqual(leerCalendario(hoja).convocatorias, [
    {
      inicioDeInscripciones: enLima('2026-12-21'),
      cierreDeInscripciones: enLima('2027-02-03'),
      anulacionDeRecibos: enLima('2027-02-04'),
      inicioDelTaller: enLima('2027-02-08'),
    },
  ])
})
