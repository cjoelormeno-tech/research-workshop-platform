import assert from 'node:assert/strict'
import { test } from 'node:test'

import { FOTO_JPG, FOTO_PNG } from '../test/archivos-ficticios.ts'
import { medidasDeLaImagen } from './medidas-de-la-imagen.ts'

test('lee el ancho y el alto de una firma PNG o JPG', () => {
  // Las dos fotos ficticias miden 40 × 30 píxeles.
  assert.deepEqual(medidasDeLaImagen(FOTO_PNG), { ancho: 40, alto: 30 })
  assert.deepEqual(medidasDeLaImagen(FOTO_JPG), { ancho: 40, alto: 30 })
})
