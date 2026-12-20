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

test('rechaza el documento de identidad en otro formato con un mensaje amable', () => {
  // Un GIF y un Word (.docx), aunque alguien les cambie el nombre a ".pdf".
  const GIF = [...Buffer.from('GIF89a contenido ficticio')]
  const WORD = [0x50, 0x4b, 0x03, 0x04, ...Buffer.from('contenido ficticio')]

  const revisiones = [GIF, WORD].map((bytes) => revisarArchivo('documentoDeIdentidad', bytes))

  const rechazo = {
    valido: false,
    mensaje: 'Tu documento de identidad debe estar en PDF, PNG o JPG. Elige otro archivo.',
  }
  assert.deepEqual(revisiones, [rechazo, rechazo])
})

test('acepta la firma en PNG o JPG y la rechaza en PDF', () => {
  const revisiones = [PNG, JPG, PDF].map((bytes) => revisarArchivo('firma', bytes))

  assert.deepEqual(revisiones, [
    { valido: true, formato: 'png' },
    { valido: true, formato: 'jpg' },
    { valido: false, mensaje: 'Tu firma debe ser una imagen PNG o JPG. Elige otro archivo.' },
  ])
})

test('acepta el comprobante de pago en PNG o JPG y lo rechaza en PDF', () => {
  // Es la captura de la transacción exitosa (Joel, 19/12, P10).
  const revisiones = [PNG, JPG, PDF].map((bytes) => revisarArchivo('comprobanteDePago', bytes))

  assert.deepEqual(revisiones, [
    { valido: true, formato: 'png' },
    { valido: true, formato: 'jpg' },
    {
      valido: false,
      mensaje: 'La captura de tu pago debe ser una imagen PNG o JPG. Elige otro archivo.',
    },
  ])
})

test('reconoce el formato con los bytes con signo que entrega Apps Script (-1 en vez de 255)', () => {
  // Utilities.base64Decode entrega cada byte entre -128 y 127.
  const conSigno = (bytes: number[]) => bytes.map((byte) => (byte > 127 ? byte - 256 : byte))

  const formatos = [PNG, JPG].map((bytes) => revisarArchivo('firma', conSigno(bytes)))

  assert.deepEqual(formatos, [
    { valido: true, formato: 'png' },
    { valido: true, formato: 'jpg' },
  ])
})

test('rechaza un archivo vacío', () => {
  const revisiones = (['documentoDeIdentidad', 'firma'] as const).map((cual) =>
    revisarArchivo(cual, []),
  )

  const rechazo = { valido: false, mensaje: 'El archivo está vacío. Elige otro archivo.' }
  assert.deepEqual(revisiones, [rechazo, rechazo])
})

test('rechaza un archivo de más de 10 MB y acepta uno de 10 MB justos', () => {
  const DIEZ_MB = 10 * 1024 * 1024
  const pngDe = (bytes: number) => {
    const archivo = new Uint8Array(bytes)
    archivo.set(PNG)
    return archivo
  }

  const justo = revisarArchivo('firma', pngDe(DIEZ_MB))
  const demasiado = revisarArchivo('firma', pngDe(DIEZ_MB + 1))

  assert.deepEqual(justo, { valido: true, formato: 'png' })
  assert.deepEqual(demasiado, {
    valido: false,
    mensaje:
      'El archivo pesa más de 10 MB. Elige uno más liviano, por ejemplo una foto con menos resolución.',
  })
})
