import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFStream,
} from 'pdf-lib'
import type { PDFPage } from 'pdf-lib'

import { unirDeclaracionYDocumento } from './declaracion-con-documento.ts'

type Medida = readonly [ancho: number, alto: number]

// En puntos (1/72 de pulgada), como mide las hojas un PDF. La DJ podría venir de Apps
// Script en tamaño carta; una cara del DNI mide 85,6 × 54 mm.
const HOJA_CARTA: Medida = [612, 792]
const CARA_DEL_DNI: Medida = [243, 153]

// Una foto ficticia de 40 × 30 píxeles, gris, en JPG. Se copia a un Uint8Array propio:
// pdf-lib lee las fotos desde el inicio de su memoria, y un Buffer chico de Node
// comparte la suya con otros.
const FOTO_JPG = bytesDe(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAeACgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD0iiiigAooooAKKKKACiiigAooooAKKKKAP//Z',
)

// La misma foto en PNG.
const FOTO_PNG = bytesDe(
  'iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQEAAAgDILV/sMWygp8PFKCT1Id5WcVisVgsFovFYrFYfLLwsAKUvwAPwQAAAABJRU5ErkJggg==',
)

function bytesDe(base64: string): Uint8Array {
  return new Uint8Array(Buffer.from(base64, 'base64'))
}

// Un PDF ficticio con una página de cada medida, cada una con un rectángulo dibujado.
async function pdfFicticio(...paginas: Medida[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  for (const [ancho, alto] of paginas) {
    pdf.addPage([ancho, alto]).drawRectangle({ x: 10, y: 10, width: ancho / 2, height: alto / 2 })
  }
  return pdf.save()
}

// Lo que se ve de cada hoja del PDF unido: su medida y cuántos dibujos traídos de otro
// archivo (páginas de un PDF o imágenes) lleva.
async function hojasDe(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes)
  return pdf.getPages().map((hoja) => ({
    medida: [Math.round(hoja.getWidth()), Math.round(hoja.getHeight())],
    dibujosTraidos: dibujosTraidos(hoja),
  }))
}

// Una hoja carta del PDF unido, con esa cantidad de dibujos traídos.
function hojaCarta(dibujosTraidos: number) {
  return { medida: [...HOJA_CARTA], dibujosTraidos }
}

function dibujosTraidos(hoja: PDFPage): number {
  return hoja.node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict)?.keys().length ?? 0
}

type Rectangulo = { x: number; y: number; ancho: number; alto: number }
// Una matriz de PDF [a b c d e f]: escala (a, d), giro o inclinación (b, c) y
// desplazamiento (e, f).
type Matriz = readonly number[]
const IDENTIDAD: Matriz = [1, 0, 0, 1, 0, 0]

// Dónde quedó cada dibujo traído en una hoja del PDF unido (numeroDeHoja desde 1), en
// puntos con dos decimales. Sigue las órdenes de dibujo de la hoja: "cm" desplaza o
// escala, "q" y "Q" guardan y recuperan la posición, "Do" dibuja. Antes de escalarla,
// una imagen mide 1 × 1 y una página traída, lo que dice su BBox.
async function dibujosDeLaHoja(bytes: Uint8Array, numeroDeHoja: number): Promise<Rectangulo[]> {
  const pdf = await PDFDocument.load(bytes)
  const hoja = pdf.getPage(numeroDeHoja - 1)
  const dibujos = hoja.node.Resources()?.lookup(PDFName.of('XObject'), PDFDict)
  const rectangulos: Rectangulo[] = []
  const guardadas: Matriz[] = []
  let operandos: string[] = []
  let matriz = IDENTIDAD
  for (const palabra of ordenesDeLaHoja(pdf, hoja)) {
    if (palabra === 'q') guardadas.push(matriz)
    else if (palabra === 'Q') matriz = guardadas.pop() ?? IDENTIDAD
    else if (palabra === 'cm') matriz = multiplicar(operandos.slice(-6).map(Number), matriz)
    else if (palabra === 'Do') {
      const dibujo = dibujos?.lookup(PDFName.of(operandos.at(-1)?.slice(1) ?? ''), PDFStream)
      const [ancho, alto] = dibujo ? medidaSinEscalar(dibujo) : [0, 0]
      const [a = 0, , , d = 0, e = 0, f = 0] = matriz
      rectangulos.push({ x: redondo(e), y: redondo(f), ancho: redondo(a * ancho), alto: redondo(d * alto) })
    }
    operandos = ['q', 'Q', 'cm', 'Do'].includes(palabra) ? [] : [...operandos, palabra]
  }
  return rectangulos
}

function ordenesDeLaHoja(pdf: PDFDocument, hoja: PDFPage): string[] {
  const contenido = hoja.node.Contents()
  const partes = contenido instanceof PDFArray ? contenido.asArray() : [contenido]
  return partes
    .map((parte) => pdf.context.lookup(parte, PDFStream))
    .map((flujo) => {
      if (!(flujo instanceof PDFRawStream)) throw new Error('Se esperaban órdenes leídas de un PDF.')
      return Buffer.from(decodePDFRawStream(flujo).decode()).toString('latin1')
    })
    .join('\n')
    .split(/\s+/)
}

function medidaSinEscalar(dibujo: PDFStream): Medida {
  if (dibujo.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')) return [1, 1]
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = dibujo.dict
    .lookup(PDFName.of('BBox'), PDFArray)
    .asArray()
    .map((numero) => (numero instanceof PDFNumber ? numero.asNumber() : 0))
  return [x2 - x1, y2 - y1]
}

// La matriz que resulta de aplicar primero m y después n.
function multiplicar(m: Matriz, n: Matriz): Matriz {
  const [ma = 0, mb = 0, mc = 0, md = 0, me = 0, mf = 0] = m
  const [na = 0, nb = 0, nc = 0, nd = 0, ne = 0, nf = 0] = n
  return [
    ma * na + mb * nc,
    ma * nb + mb * nd,
    mc * na + md * nc,
    mc * nb + md * nd,
    me * na + mf * nc + ne,
    me * nb + mf * nd + nf,
  ]
}

function redondo(numero: number): number {
  return Math.round(numero * 100) / 100
}

test('une la DJ y el documento de identidad en PDF: primero las hojas de la DJ y después el documento, en una hoja del mismo tamaño', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA, HOJA_CARTA)
  const documento = { formato: 'pdf', bytes: await pdfFicticio(CARA_DEL_DNI) } as const

  const unido = await unirDeclaracionYDocumento(declaracion, documento)

  assert.deepEqual(await hojasDe(unido), [
    hojaCarta(0),
    hojaCarta(0),
    hojaCarta(1),
  ])
})

test('el documento en PDF de dos páginas (una por cara) queda en una sola hoja', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const documento = { formato: 'pdf', bytes: await pdfFicticio(CARA_DEL_DNI, CARA_DEL_DNI) } as const

  const unido = await unirDeclaracionYDocumento(declaracion, documento)

  assert.deepEqual(await hojasDe(unido), [
    hojaCarta(0),
    hojaCarta(2),
  ])
})

test('un documento en PDF de más de dos páginas sigue en las hojas siguientes, de dos en dos', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const paginas = [CARA_DEL_DNI, CARA_DEL_DNI, CARA_DEL_DNI, CARA_DEL_DNI, CARA_DEL_DNI]
  const documento = { formato: 'pdf', bytes: await pdfFicticio(...paginas) } as const

  const unido = await unirDeclaracionYDocumento(declaracion, documento)

  assert.deepEqual(await hojasDe(unido), [
    hojaCarta(0),
    hojaCarta(2),
    hojaCarta(2),
    hojaCarta(1),
  ])
})

test('pone la foto del documento en JPG en la hoja que sigue a la DJ, del mismo tamaño', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)

  const unido = await unirDeclaracionYDocumento(declaracion, { formato: 'jpg', bytes: FOTO_JPG })

  assert.deepEqual(await hojasDe(unido), [
    hojaCarta(0),
    hojaCarta(1),
  ])
})

test('pone también la foto del documento en PNG', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)

  const unido = await unirDeclaracionYDocumento(declaracion, { formato: 'png', bytes: FOTO_PNG })

  assert.deepEqual(await hojasDe(unido), [
    hojaCarta(0),
    hojaCarta(1),
  ])
})

test('la foto o la página del documento entra completa en la hoja, con margen y sin deformarse', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const paginaAlta = await pdfFicticio([200, 400])

  // La foto de 40 × 30 es más ancha que alta; la página, más alta que ancha.
  const conLaFoto = await unirDeclaracionYDocumento(declaracion, { formato: 'jpg', bytes: FOTO_JPG })
  const conLaPagina = await unirDeclaracionYDocumento(declaracion, { formato: 'pdf', bytes: paginaAlta })

  // Con márgenes de media pulgada (36 puntos), en la hoja carta queda un espacio de 540 × 720.
  // La foto llena el ancho (540 × 405, como 40 × 30) y queda centrada en el alto.
  assert.deepEqual(await dibujosDeLaHoja(conLaFoto, 2), [{ x: 36, y: 193.5, ancho: 540, alto: 405 }])
  // La página llena el alto (360 × 720, como 200 × 400) y queda centrada en el ancho.
  assert.deepEqual(await dibujosDeLaHoja(conLaPagina, 2), [{ x: 126, y: 36, ancho: 360, alto: 720 }])
})

test('las dos caras van una debajo de la otra, cada una en su mitad de la hoja', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const documento = { formato: 'pdf', bytes: await pdfFicticio(CARA_DEL_DNI, CARA_DEL_DNI) } as const

  const unido = await unirDeclaracionYDocumento(declaracion, documento)

  // Del espacio de 540 × 720, cada cara tiene una mitad de 540 × 342, separadas por otro
  // margen de 36. Cada cara llena el ancho (540 × 340, como 243 × 153) y queda centrada en
  // su mitad. En un PDF la altura se cuenta desde abajo: la primera cara va arriba.
  assert.deepEqual(await dibujosDeLaHoja(unido, 2), [
    { x: 36, y: 415, ancho: 540, alto: 340 },
    { x: 36, y: 37, ancho: 540, alto: 340 },
  ])
})

test('une sin usar setTimeout, que Apps Script no tiene, aunque el documento tenga muchas páginas', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  // pdf-lib hace una pausa cada 50 o 100 partes del PDF: así no traba un navegador.
  const muchasPaginas = Array.from({ length: 60 }, () => CARA_DEL_DNI)
  const documento = { formato: 'pdf', bytes: await pdfFicticio(...muchasPaginas) } as const
  const setTimeoutReal = globalThis.setTimeout
  let pausas = 0
  globalThis.setTimeout = ((alCumplirse: () => void) => {
    pausas += 1
    return setTimeoutReal(alCumplirse, 0)
  }) as typeof setTimeout

  try {
    await unirDeclaracionYDocumento(declaracion, documento)
  } finally {
    globalThis.setTimeout = setTimeoutReal
  }

  assert.equal(pausas, 0)
})

// Un PDF mínimo, con una hoja, que dice estar protegido con contraseña (lleva /Encrypt).
const PDF_CON_CONTRASENA = [
  '%PDF-1.4',
  '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
  '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
  '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 243 153] >> endobj',
  '4 0 obj << /Filter /Standard /V 1 /R 2 /O (x) /U (y) /P -4 >> endobj',
  'trailer << /Root 1 0 R /Encrypt 4 0 R /Size 5 >>',
  '%%EOF',
].join('\n')

test('si el documento no se puede leer (PDF dañado o con contraseña, o una foto dañada), lo dice con un error propio', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  // Empiezan como un PDF o un JPG, que es lo que revisa H6 al subirlos.
  const ilegibles = [
    { formato: 'pdf', bytes: new Uint8Array(Buffer.from('%PDF-1.7\nun documento dañado')) },
    { formato: 'pdf', bytes: new Uint8Array(Buffer.from(PDF_CON_CONTRASENA)) },
    { formato: 'jpg', bytes: new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]) },
  ] as const

  for (const documento of ilegibles) {
    await assert.rejects(unirDeclaracionYDocumento(declaracion, documento), {
      name: 'DocumentoIlegible',
      message: 'No se pudo leer el documento de identidad para unirlo a la declaración jurada.',
    })
  }
})

test('un PDF del documento con una página sin contenido también se avisa con el error propio', async () => {
  // pdf-lib copia las páginas recién al guardar el PDF unido: ahí aparece el problema.
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const sinContenido = await PDFDocument.create()
  sinContenido.addPage([...CARA_DEL_DNI])
  const documento = { formato: 'pdf', bytes: await sinContenido.save() } as const

  await assert.rejects(unirDeclaracionYDocumento(declaracion, documento), {
    name: 'DocumentoIlegible',
  })
})
