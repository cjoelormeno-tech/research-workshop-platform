import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hojaEnMemoria } from '../test/dobles-de-google.ts'
import { leerDocumentosConDeuda } from './deudas.ts'

// La pestaña Deudas de BD_Inscripciones: el asistente de pagos escribe el número
// de documento en "ID" y elige "con deuda" o "sin deuda" en "Deuda".
const TITULOS = ['ID', 'Deuda']

test('lee los documentos marcados "con deuda" desde la pestaña Deudas (hoja en memoria)', () => {
  const hoja = hojaEnMemoria([TITULOS, ['00000001', 'con deuda'], ['00000002', 'con deuda']])

  assert.deepEqual(leerDocumentosConDeuda(hoja), new Set(['00000001', '00000002']))
})

test('una fila marcada "sin deuda" o sin marca no cuenta como deuda', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000001', 'sin deuda'],
    ['00000002', ''],
    ['00000003', 'con deuda'],
  ])

  assert.deepEqual(leerDocumentosConDeuda(hoja), new Set(['00000003']))
})

test('en la pestaña Deudas, la última marca de cada egresado es la que vale', () => {
  // H9b: el panel agrega una fila por marca. Una fila sin marca no borra la anterior.
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000001', 'con deuda'],
    ['00000002', 'sin deuda'],
    ['00000003', 'con deuda'],
    ['00000001', 'sin deuda'],
    ['00000002', 'con deuda'],
    ['00000003', ''],
  ])

  assert.deepEqual(leerDocumentosConDeuda(hoja), new Set(['00000002', '00000003']))
})

test('reconoce la marca aunque el documento en Deudas tenga espacios o minúsculas, o haya perdido los ceros iniciales', () => {
  // Si la columna tiene formato de número, Google Sheets guarda 00000007 como 7.
  const hoja = hojaEnMemoria([TITULOS, [' xx000000 ', 'con deuda'], [7, 'con deuda']])

  assert.deepEqual(leerDocumentosConDeuda(hoja), new Set(['XX000000', '00000007']))
})

test('reconoce la marca "con deuda" aunque tenga mayúsculas o espacios', () => {
  const hoja = hojaEnMemoria([TITULOS, ['00000001', 'Con Deuda'], ['00000002', ' con deuda ']])

  assert.deepEqual(leerDocumentosConDeuda(hoja), new Set(['00000001', '00000002']))
})

test('avisa en el registro cuántas filas de Deudas tienen una marca desconocida, sin datos personales', () => {
  const hoja = hojaEnMemoria([
    TITULOS,
    ['00000001', 'debe'],
    ['00000002', 'sí'],
    ['00000003', 'sin deuda'],
    ['00000004', ''],
    ['00000005', 'con deuda'],
  ])
  const avisos: string[] = []

  leerDocumentosConDeuda(hoja, (aviso) => avisos.push(aviso))

  assert.deepEqual(avisos, [
    'Filas de la pestaña Deudas con una marca desconocida: 2. No cuentan como deuda; ' +
      'usa "con deuda" o "sin deuda".',
  ])
})

test('avisa con un error claro si a la pestaña Deudas le falta una columna', () => {
  const sinLaColumnaDeuda = hojaEnMemoria([['ID', 'Estado'], ['00000001', 'con deuda']])

  assert.throws(() => leerDocumentosConDeuda(sinLaColumnaDeuda), {
    message: 'A la pestaña Deudas le falta la columna "Deuda". Revisa la fila de títulos.',
  })
})
