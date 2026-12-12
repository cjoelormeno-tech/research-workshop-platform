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
