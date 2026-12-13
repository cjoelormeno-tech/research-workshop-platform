import assert from 'node:assert/strict'
import { test } from 'node:test'

import { revisarArchivo } from './revisar-archivo.ts'

// Los primeros bytes de cada formato, seguidos de un contenido ficticio.
const PDF = [...Buffer.from('%PDF-1.7\ncontenido ficticio')]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.from('contenido ficticio')]
const JPG = [0xff, 0xd8, 0xff, 0xe0, ...Buffer.from('contenido ficticio')]

test('acepta el documento de identidad en PDF, PNG o JPG, reconociéndolo por su contenido', () => {
  const formatos = [PDF, PNG, JPG].map((bytes) => revisarArchivo('documentoDeIdentidad', bytes))

  assert.deepEqual(formatos, [
    { valido: true, formato: 'pdf' },
    { valido: true, formato: 'png' },
    { valido: true, formato: 'jpg' },
  ])
})
