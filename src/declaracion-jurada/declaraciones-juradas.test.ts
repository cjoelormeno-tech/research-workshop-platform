import assert from 'node:assert/strict'
import { test } from 'node:test'

import { filaDeLaDeclaracion } from './declaraciones-juradas.ts'

test('arma la fila de "Declaraciones juradas" con el documento y la fecha, cada uno bajo su título', () => {
  const titulos = ['Fecha de aceptación', 'ID']
  const fecha = new Date('2026-12-21T15:00:00Z')

  const fila = filaDeLaDeclaracion(titulos, '00000000', fecha)

  assert.deepEqual(fila, [fecha, '00000000'])
})
