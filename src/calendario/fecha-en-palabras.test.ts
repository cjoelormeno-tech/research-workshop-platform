import assert from 'node:assert/strict'
import { test } from 'node:test'

import { fechaEnPalabras } from './fecha-en-palabras.ts'

test('escribe una fecha de BD_Calendario en palabras, en la zona horaria de la hoja', () => {
  // Sheets entrega cada fecha a la medianoche de la zona horaria de la hoja. Con una hoja
  // en Tokio, esa medianoche todavía es el día anterior en Lima y en UTC.
  const tresDeFebreroEnTokio = new Date('2027-02-03T00:00:00+09:00')

  assert.equal(fechaEnPalabras(tresDeFebreroEnTokio, 'Asia/Tokyo'), 'miércoles 3 de febrero de 2027')
  assert.equal(
    fechaEnPalabras(new Date('2026-12-21T00:00:00-05:00'), 'America/Lima'),
    'lunes 21 de diciembre de 2026',
  )
})
