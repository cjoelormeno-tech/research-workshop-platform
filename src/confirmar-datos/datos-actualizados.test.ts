import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hojaEnMemoria } from '../test/dobles-de-google.ts'
import { leerDatosActualizados } from './datos-actualizados.ts'

const TITULOS = [
  'ID',
  'Fecha',
  'Nombres',
  'Apellido Paterno',
  'Apellido Materno',
  'Correo personal',
  'Teléfono',
]
const EL_LUNES = new Date('2026-12-21T15:00:00Z')
const EL_MARTES = new Date('2026-12-22T15:00:00Z')

test('lee de la pestaña "Datos actualizados" el dato más reciente de cada egresado', () => {
  // Cada confirmación con cambios agrega una fila; las celdas sin cambio quedan vacías.
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000000', EL_LUNES, '', '', '', 'primero@example.com', 900000123],
    ['00000001', EL_LUNES, 'Egresado Corregido', '', '', '', ''],
    ['00000000', EL_MARTES, '', '', 'Corregida', 'segundo@example.com', ''],
  ])

  const actualizados = leerDatosActualizados(hoja)

  assert.deepEqual(
    actualizados,
    new Map([
      [
        '00000000',
        { celular: '900000123', apellidoMaterno: 'Corregida', correoPersonal: 'segundo@example.com' },
      ],
      ['00000001', { nombres: 'Egresado Corregido' }],
    ]),
  )
})
