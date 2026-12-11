import assert from 'node:assert/strict'
import { test } from 'node:test'

import { reconocerEgresado } from './reconocer-egresado.ts'

test('no reconoce a nadie cuando la lista de egresados está vacía', () => {
  const resultado = reconocerEgresado([], { documento: '00000000', fechaNacimiento: '15/03/1990' })

  assert.equal(resultado.reconocido, false)
})
