import assert from 'node:assert/strict'
import { test } from 'node:test'

import { lugarYFecha } from './declaracion-para-imprimir.ts'

test('escribe la fecha en palabras: "San Isidro, 21 de diciembre de 2026", en hora de Lima', () => {
  // Las 23:30 del lunes 21/12/2026 en Lima ya son el 22/12 en hora universal.
  const fecha = new Date('2026-12-22T04:30:00Z')

  assert.equal(lugarYFecha(fecha), 'San Isidro, 21 de diciembre de 2026')
})
