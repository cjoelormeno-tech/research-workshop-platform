import assert from 'node:assert/strict'
import { test } from 'node:test'

import { filaDeLaDeclaracion } from './declaraciones-juradas.ts'

test('arma la fila de "Declaraciones juradas" con el documento, la fecha y la dirección, cada uno bajo su título', () => {
  const titulos = ['Dirección', 'ID', 'Fecha de aceptación']
  const fecha = new Date('2026-12-21T15:00:00Z')

  const fila = filaDeLaDeclaracion(titulos, '00000000', fecha, 'Av. Ficticia 123, Lima')

  assert.deepEqual(fila, ['Av. Ficticia 123, Lima', '00000000', fecha])
})
