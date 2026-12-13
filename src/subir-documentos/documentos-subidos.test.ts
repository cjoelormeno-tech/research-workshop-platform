import assert from 'node:assert/strict'
import { test } from 'node:test'

import { filaDelDocumentoSubido, nombreDelArchivo } from './documentos-subidos.ts'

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

test('arma la fila de "Documentos subidos" con el documento, cuál es, el archivo y la fecha, cada uno bajo su título', () => {
  const titulos = ['Fecha de subida', 'ID del archivo', 'Documento', 'ID']
  const fecha = new Date('2026-12-21T15:00:00Z')

  const filas = [
    filaDelDocumentoSubido(titulos, '00000000', 'documentoDeIdentidad', 'archivo-ficticio-1', fecha),
    filaDelDocumentoSubido(titulos, '00000000', 'firma', 'archivo-ficticio-2', fecha),
  ]

  assert.deepEqual(filas, [
    [fecha, 'archivo-ficticio-1', 'Documento de identidad', '00000000'],
    [fecha, 'archivo-ficticio-2', 'Firma', '00000000'],
  ])
})
