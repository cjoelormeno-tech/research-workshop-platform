import assert from 'node:assert/strict'
import { test } from 'node:test'

import { nombreDelArchivo } from './documentos-subidos.ts'

test('nombra cada archivo sin datos personales, con lo que es y su formato', () => {
  const nombres = [
    nombreDelArchivo('documentoDeIdentidad', 'pdf', 'codigo-ficticio-1'),
    nombreDelArchivo('firma', 'jpg', 'codigo-ficticio-2'),
  ]

  assert.deepEqual(nombres, [
    'documento-de-identidad-codigo-ficticio-1.pdf',
    'firma-codigo-ficticio-2.jpg',
  ])
})
