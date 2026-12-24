import assert from 'node:assert/strict'
import { test } from 'node:test'

import { JSDOM } from 'jsdom'

import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { DECLARACIONES_DEL_ANEXO_3 } from './anexo-3.ts'
import { declaracionParaImprimir, lugarYFecha } from './declaracion-para-imprimir.ts'
import type { DeclaracionParaImprimir } from './declaracion-para-imprimir.ts'

const EGRESADA: Egresado = {
  documento: '00000789',
  fechaNacimiento: '15/03/1990',
  nombres: 'Egresada de Prueba',
  programa: 'MAESTRÍA EN SOLUCIÓN DE CONFLICTOS (A DISTANCIA)',
  apellidoPaterno: 'Ficticia',
  apellidoMaterno: 'Inventada',
  celular: '900000123',
  correoPersonal: 'egresada@example.com',
}

// El lunes 21/12/2026 a las 10:00 de Lima.
const FECHA = new Date('2026-12-21T15:00:00Z')
// Solo el inicio de un PNG, en base64: una firma ficticia.
const FIRMA = { tipo: 'image/png', base64: 'iVBORw0KGgo=' }

// La letra Poppins en base64, normal y negrita: una ficticia, solo para ver dónde va.
const POPPINS = { normal: 'd09GMgABAAAA', negrita: 'd09GMgABBBBB' }

// La DJ de la egresada de prueba, con lo que cambie cada prueba.
function imprimir(cambios: Partial<DeclaracionParaImprimir> = {}): string {
  return declaracionParaImprimir({
    egresado: EGRESADA,
    fecha: FECHA,
    firma: FIRMA,
    poppins: POPPINS,
    ...cambios,
  })
}

// El texto de la DJ como se lee, con los espacios y los saltos de línea juntados.
function textoDe(html: string): string {
  return (new JSDOM(html).window.document.body.textContent ?? '').replace(/\s+/g, ' ')
}

test('escribe la fecha en palabras: "San Isidro, 21 de diciembre de 2026", en hora de Lima', () => {
  // Las 23:30 del lunes 21/12/2026 en Lima ya son el 22/12 en hora universal.
  const fecha = new Date('2026-12-22T04:30:00Z')

  assert.equal(lugarYFecha(fecha), 'San Isidro, 21 de diciembre de 2026')
})

// Las líneas de los datos del egresado, como se leen.
function lineasDeLosDatos(html: string): string[] {
  const { document } = new JSDOM(html).window
  return [...document.querySelectorAll('#datos-del-egresado p')].map((linea) =>
    (linea.textContent ?? '').replace(/\s+/g, ' ').trim(),
  )
}

test('la DJ para imprimir lleva el nombre, el documento, la maestría, el correo y el celular completos, en líneas', () => {
  const html = imprimir()

  // En pantalla se ven en parte ocultos; el PDF los lleva completos. Una línea por dato, en
  // el orden del Anexo 3 (Joel, 24/12); "Dirección" es el correo (Joel, 13/12).
  assert.deepEqual(lineasDeLosDatos(html), [
    'Yo, Egresada de Prueba Ficticia Inventada',
    'Identificado(a) con documento N.º 00000789',
    'Egresado(a) de la Maestría en Solución de Conflictos',
    'Correo electrónico: egresada@example.com',
    'Teléfono: 900000123',
  ])
})

test('la DJ para imprimir lleva el título y las once declaraciones del Anexo 3, las mismas de la página', () => {
  const html = imprimir()

  const { document } = new JSDOM(html).window
  // Centrado y en mayúsculas, como en los anexos (Joel, 24/12).
  const titulo = document.querySelector('h1')
  assert.equal(titulo?.textContent, 'DECLARACIÓN JURADA DE PARTICIPACIÓN DEL TALLER DE INVESTIGACIÓN')
  assert.equal(titulo?.style.textAlign, 'center')
  assert.equal(document.querySelectorAll('#dj-declaraciones > li').length, 11)
  assert.ok(html.includes(DECLARACIONES_DEL_ANEXO_3))
})

test('la DJ para imprimir termina con "Atentamente," y la fecha "San Isidro, ..."', () => {
  const html = imprimir({ fecha: new Date('2026-12-22T04:30:00Z') })

  assert.match(
    textoDe(html),
    /de él se deriven\. Atentamente, San Isidro, 21 de diciembre de 2026/,
  )
})

test('"Atentamente," va a la izquierda y el lugar y la fecha a la derecha, en la misma línea', () => {
  const html = imprimir()

  // Como en el Anexo 3. Una tabla, que el convertidor de Apps Script sí respeta.
  const celdas = new JSDOM(html).window.document.querySelectorAll('#cierre td')
  assert.equal(celdas.length, 2)
  assert.equal(celdas[0]?.textContent, 'Atentamente,')
  assert.equal(celdas[1]?.textContent, 'San Isidro, 21 de diciembre de 2026')
  assert.equal((celdas[1] as HTMLElement | undefined)?.style.textAlign, 'right')
})

test('coloca la firma en el lugar de la firma, como imagen dentro del documento', () => {
  const html = imprimir({ firma: { tipo: 'image/jpeg', base64: '/9j/4AAQ' } })

  const { document } = new JSDOM(html).window
  // Dentro del documento y no un enlace a Drive: el PDF se ve igual sin conexión.
  assert.equal(
    document.querySelector('#firma img')?.getAttribute('src'),
    'data:image/jpeg;base64,/9j/4AAQ',
  )
  // Después de la fecha, sobre la palabra "Firma".
  assert.match(textoDe(html), /San Isidro, 21 de diciembre de 2026 Firma $/)
})

test('sin medidas (un archivo que no se pudo leer), la firma va con el ancho del recuadro', () => {
  const html = imprimir({ firma: { tipo: 'image/jpeg', base64: '/9j/4AAQ' } })

  const firma = new JSDOM(html).window.document.querySelector('#firma img')
  // Una foto de celular mide unos 4000 píxeles de ancho, varias veces una hoja A4: se
  // muestra con el ancho del recuadro (H16). Sin alto, la firma conserva su proporción.
  assert.equal(firma?.getAttribute('width'), '200')
  assert.equal(firma?.hasAttribute('height'), false)
})

test('achica la firma para que entre en un recuadro de 200 × 70 píxeles sin deformarla', () => {
  // Para que la DJ quepa en una hoja con la firma (Joel, 24/12).
  const medidaDeLaFirma = (ancho: number, alto: number) => {
    const html = imprimir({ firma: { ...FIRMA, medidas: { ancho, alto } } })
    const firma = new JSDOM(html).window.document.querySelector('#firma img')
    return [firma?.getAttribute('width'), firma?.getAttribute('height')]
  }

  // Una foto cuadrada o alta la limita el alto; una firma larga, el ancho.
  assert.deepEqual(medidaDeLaFirma(3000, 3000), ['70', '70'])
  assert.deepEqual(medidaDeLaFirma(1200, 4000), ['21', '70'])
  assert.deepEqual(medidaDeLaFirma(800, 100), ['200', '25'])
})

test('una firma girada va solo con un ancho que entra en el recuadro de pie o acostada', () => {
  // Una foto vertical de celular: se guardó de 4032 × 3024 y pide verse girada. No se sabe
  // si el conversor de Apps Script la endereza: con solo el ancho conserva su proporción, y
  // 52 píxeles de ancho dan 69 de alto de pie o 39 acostada.
  const html = imprimir({ firma: { ...FIRMA, medidas: { ancho: 4032, alto: 3024, girada: true } } })

  const firma = new JSDOM(html).window.document.querySelector('#firma img')
  assert.equal(firma?.getAttribute('width'), '52')
  assert.equal(firma?.hasAttribute('height'), false)
})

test('la DJ usa la letra Poppins incrustada, con Arial de respaldo, en tamaño pequeño', () => {
  const { document, getComputedStyle } = new JSDOM(imprimir()).window

  // Dentro del documento, como la firma: Apps Script no descarga letras de internet. Si su
  // conversor no la entiende, la DJ sale en Arial.
  const estilos = document.querySelector('style')?.textContent ?? ''
  assert.match(estilos, /font-weight: 400;\s*src: url\(data:font\/woff2;base64,d09GMgABAAAA\)/)
  assert.match(estilos, /font-weight: 700;\s*src: url\(data:font\/woff2;base64,d09GMgABBBBB\)/)
  const cuerpo = getComputedStyle(document.body)
  assert.equal(cuerpo.fontFamily, 'Poppins, Arial, sans-serif')
  // 8,5 puntos (unos 11,3 píxeles), para que el Anexo 3 quepa en una hoja con la firma
  // (Joel, 24/12) aun si el conversor deja márgenes de una pulgada.
  assert.equal(cuerpo.fontSize, '11.3333px')
})

test('la DJ para imprimir lleva el logo arriba a la derecha, como imagen dentro del documento', () => {
  const html = imprimir({ logo: { tipo: 'image/png', base64: 'iVBORw0KGgo=' } })

  const { document } = new JSDOM(html).window
  const logo = document.getElementById('logo')
  // Como en los anexos del documento del taller (Joel, 24/12): antes del título, a la derecha.
  assert.equal(document.body.firstElementChild, logo)
  assert.equal(logo?.style.textAlign, 'right')
  assert.equal(logo?.querySelector('img')?.getAttribute('src'), 'data:image/png;base64,iVBORw0KGgo=')
})

test('los cinco datos del egresado van juntos, con menos espacio entre sí que los párrafos del Anexo 3', () => {
  const { document, getComputedStyle } = new JSDOM(imprimir()).window

  // Ley de proximidad: lo que va junto se ve junto. Y la hoja gana espacio para la firma.
  const espacioDebajo = (parrafo: Element | null | undefined) =>
    parseFloat(parrafo ? getComputedStyle(parrafo).marginBottom : 'NaN')
  const unDato = document.querySelector('#datos-del-egresado p')
  const parrafoDelAnexo = document.querySelector('#datos-del-egresado + p')
  assert.match(parrafoDelAnexo?.textContent ?? '', /^Ante Ud\./)
  assert.ok(espacioDebajo(unDato) < espacioDebajo(parrafoDelAnexo))
})

test('el logo de la DJ va a 150 píxeles de ancho, para no ocupar la hoja', () => {
  const html = imprimir({ logo: { tipo: 'image/png', base64: 'iVBORw0KGgo=' } })

  // El logo del Drive puede ser grande; sin alto, conserva su proporción.
  const logo = new JSDOM(html).window.document.querySelector('#logo img')
  assert.equal(logo?.getAttribute('width'), '150')
  assert.equal(logo?.hasAttribute('height'), false)
})

test('los datos del egresado no cambian el documento: "<", "&" y las comillas se escriben como texto', () => {
  const html = imprimir({
    egresado: { ...EGRESADA, nombres: 'Ana <img src="x"> & Lu', apellidoPaterno: "D'Ángelo" },
    firma: { tipo: 'image/png" title="x', base64: 'iVBORw0KGgo=' },
  })

  const { document } = new JSDOM(html).window
  assert.equal(document.querySelectorAll('img').length, 1)
  assert.equal(document.querySelector('#firma img')?.hasAttribute('title'), false)
  assert.equal(lineasDeLosDatos(html)[0], `Yo, Ana <img src="x"> & Lu D'Ángelo Inventada`)
})
