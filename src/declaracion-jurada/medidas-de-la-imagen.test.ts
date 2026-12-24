import assert from 'node:assert/strict'
import { test } from 'node:test'

import { FOTO_JPG, FOTO_PNG } from '../test/archivos-ficticios.ts'
import { medidasDeLaImagen } from './medidas-de-la-imagen.ts'

test('lee el ancho y el alto de una firma PNG o JPG', () => {
  // Las dos fotos ficticias miden 40 × 30 píxeles.
  assert.deepEqual(medidasDeLaImagen(FOTO_PNG), { ancho: 40, alto: 30 })
  assert.deepEqual(medidasDeLaImagen(FOTO_JPG), { ancho: 40, alto: 30 })
})

test('un archivo que no es PNG ni JPG no tiene medidas', () => {
  assert.equal(medidasDeLaImagen(new Uint8Array(Buffer.from('%PDF-1.7 no es una imagen'))), undefined)
  assert.equal(medidasDeLaImagen(new Uint8Array()), undefined)
  // Empieza como un PNG, pero su primer trozo no es la cabecera.
  const sinCabecera = Uint8Array.from([...FOTO_PNG.subarray(0, 12), ...Buffer.from('IDAT'), ...FOTO_PNG.subarray(16)])
  assert.equal(medidasDeLaImagen(sinCabecera), undefined)
})

test('un PNG cortado antes de sus medidas no tiene medidas', () => {
  // La página solo revisa los primeros bytes: un PNG cortado pasa como firma.
  assert.equal(medidasDeLaImagen(FOTO_PNG.subarray(0, 20)), undefined)
  assert.equal(medidasDeLaImagen(FOTO_PNG.subarray(0, 23)), undefined)
})

// El JPG ficticio con una marca más justo después de su inicio (0xFF 0xD8).
function jpgConMarcaAlInicio(tipo: number, datos: number[]): Uint8Array {
  const largo = datos.length + 2
  return Uint8Array.from([0xff, 0xd8, 0xff, tipo, largo >> 8, largo & 0xff, ...datos, ...FOTO_JPG.subarray(2)])
}

test('un JPG con tablas antes del cuadro lee las medidas del cuadro', () => {
  // 0xC4 (tablas de Huffman), 0xC8 y 0xCC parecen marcas de cuadro, pero no lo son.
  for (const tipo of [0xc4, 0xc8, 0xcc]) {
    assert.deepEqual(medidasDeLaImagen(jpgConMarcaAlInicio(tipo, [0, 1, 2, 3, 4, 5, 6])), { ancho: 40, alto: 30 })
  }
})

test('una imagen que dice medir 0 píxeles de ancho o de alto no tiene medidas', () => {
  // Con 0, la DJ calcularía un tamaño imposible (NaN) y la firma no se vería.
  const png = (ancho: number, alto: number) => {
    const copia = Uint8Array.from(FOTO_PNG)
    new DataView(copia.buffer).setUint32(16, ancho)
    new DataView(copia.buffer).setUint32(20, alto)
    return copia
  }
  assert.equal(medidasDeLaImagen(png(0, 30)), undefined)
  assert.equal(medidasDeLaImagen(png(40, 0)), undefined)
  // Un JPG puede decir alto 0 y darlo más adelante (marca DNL).
  const cuadro = FOTO_JPG.findIndex((byte, i) => byte === 0xff && FOTO_JPG[i + 1] === 0xc0)
  const jpg = Uint8Array.from(FOTO_JPG)
  new DataView(jpg.buffer).setUint16(cuadro + 5, 0)
  assert.equal(medidasDeLaImagen(jpg), undefined)
})

test('un JPG cortado o sin cuadro no tiene medidas', () => {
  // Cortado justo antes de las medidas del cuadro (0xFF 0xC0, largo, precisión, alto, ancho).
  const cuadro = FOTO_JPG.findIndex((byte, i) => byte === 0xff && FOTO_JPG[i + 1] === 0xc0)
  assert.equal(medidasDeLaImagen(FOTO_JPG.subarray(0, cuadro + 8)), undefined)
  // Después del inicio no viene una marca (0xFF): no se sigue leyendo.
  const sinMarca = Uint8Array.from(FOTO_JPG)
  sinMarca[2] = 0x00
  assert.equal(medidasDeLaImagen(sinMarca), undefined)
})
