import assert from 'node:assert/strict'
import { test } from 'node:test'

import { leerEgresados } from './bd-egresados.ts'
import type { Hoja } from './bd-egresados.ts'

// Doble en memoria de una hoja de Google Sheets: solo lo que el sistema usa.
function hojaEnMemoria(filas: unknown[][]): Hoja {
  return { getDataRange: () => ({ getValues: () => filas }) }
}

// Google Sheets entrega las celdas de fecha como Date, a la medianoche de la
// zona horaria de la hoja (Lima, UTC-5).
const QUINCE_DE_MARZO_DE_1990_EN_LIMA = new Date('1990-03-15T05:00:00Z')

test('lee los egresados y su fecha de nacimiento desde BD_Egresados (hoja en memoria)', () => {
  const hoja = hojaEnMemoria([
    ['Documento', 'Fecha de nacimiento', 'Nombres'],
    ['00000000', QUINCE_DE_MARZO_DE_1990_EN_LIMA, 'Egresada de Prueba'],
  ])

  assert.deepEqual(leerEgresados(hoja), [
    { documento: '00000000', fechaNacimiento: '15/03/1990', nombres: 'Egresada de Prueba' },
  ])
})

test('encuentra las columnas de BD_Egresados por su título aunque cambien de lugar', () => {
  const hoja = hojaEnMemoria([
    ['Nombres', 'Apellidos', 'Fecha de nacimiento', 'Documento'],
    ['Egresada de Prueba', 'Apellido Ficticio', QUINCE_DE_MARZO_DE_1990_EN_LIMA, '00000000'],
  ])

  assert.deepEqual(leerEgresados(hoja), [
    { documento: '00000000', fechaNacimiento: '15/03/1990', nombres: 'Egresada de Prueba' },
  ])
})
