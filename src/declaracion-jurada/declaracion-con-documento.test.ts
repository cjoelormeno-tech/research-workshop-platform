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

import {
  CARA_DEL_DNI,
  FOTO_JPG,
  FOTO_PNG,
  hojasDe,
  PDF_CON_CONTRASENA,
  pdfFicticio,
  pngAnimado,
  pngConMedidaEscondida,
  pngLiso,
} from '../test/archivos-ficticios.ts'
import type { Medida } from '../test/archivos-ficticios.ts'
import { unirDeclaracionYDocumento } from './declaracion-con-documento.ts'

// En puntos, como la DJ podría venir de Apps Script: tamaño carta.
const HOJA_CARTA: Medida = [612, 792]

// Una hoja carta del PDF unido, con esa cantidad de dibujos traídos.
function hojaCarta(dibujosTraidos: number) {
  return { medida: [...HOJA_CARTA], dibujosTraidos }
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

// El mismo PDF con 300 partes sueltas más: flujos de PDF que no se dibujan.
async function conMuchasPartes(bytes: Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(bytes)
  for (let parte = 0; parte < 300; parte++) pdf.context.register(pdf.context.stream('% parte suelta'))
  return pdf.save()
}

test('une sin usar setTimeout, que Apps Script no tiene, aunque los PDF tengan muchas partes', async () => {
  // pdf-lib hace una pausa cada 50 o 100 partes del PDF al leerlo y al guardarlo: así no
  // traba un navegador.
  const declaracion = await conMuchasPartes(await pdfFicticio(HOJA_CARTA))
  const bytes = await conMuchasPartes(await pdfFicticio(CARA_DEL_DNI, CARA_DEL_DNI))
  const documento = { formato: 'pdf', bytes } as const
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

test('el error propio dice el motivo: un PDF con contraseña "tiene contraseña" y uno dañado "está dañado"', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const conContrasena = new Uint8Array(Buffer.from(PDF_CON_CONTRASENA))
  const danado = new Uint8Array(Buffer.from('%PDF-1.7\nun documento dañado'))

  await assert.rejects(unirDeclaracionYDocumento(declaracion, { formato: 'pdf', bytes: conContrasena }), {
    name: 'DocumentoIlegible',
    motivo: 'tiene contraseña',
  })
  await assert.rejects(unirDeclaracionYDocumento(declaracion, { formato: 'pdf', bytes: danado }), {
    name: 'DocumentoIlegible',
    motivo: 'está dañado',
  })
})

test('un documento en PDF de más de 10 páginas no se une: lo dice con el error propio y su motivo', async () => {
  // Un DNI, un carné o un pasaporte tiene 1 o 2 páginas; un PDF armado a propósito, miles.
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const diez = await pdfFicticio(...Array.from({ length: 10 }, () => CARA_DEL_DNI))
  const once = await pdfFicticio(...Array.from({ length: 11 }, () => CARA_DEL_DNI))

  const conDiez = await unirDeclaracionYDocumento(declaracion, { formato: 'pdf', bytes: diez })

  // Con 10 sí: la DJ y cinco hojas de dos caras.
  assert.equal((await hojasDe(conDiez)).length, 6)
  await assert.rejects(unirDeclaracionYDocumento(declaracion, { formato: 'pdf', bytes: once }), {
    name: 'DocumentoIlegible',
    motivo: 'tiene más de 10 páginas',
  })
})

// Un PDF mínimo armado a propósito: su árbol de páginas nombra dos veces la misma página.
// Repitiendo así un nodo en cada nivel, un archivo de 1 KB tiene miles de "páginas".
const CONTENIDO_DE_LA_PAGINA = '0 0 10 10 re f\n'
const PDF_CON_PAGINA_REPETIDA = [
  '%PDF-1.4',
  '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
  '2 0 obj << /Type /Pages /Kids [3 0 R 3 0 R] /Count 2 >> endobj',
  '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 243 153] /Contents 4 0 R >> endobj',
  `4 0 obj << /Length ${CONTENIDO_DE_LA_PAGINA.length} >>`,
  'stream',
  `${CONTENIDO_DE_LA_PAGINA}endstream`,
  'endobj',
  'trailer << /Root 1 0 R /Size 5 >>',
  '%%EOF',
].join('\n')

test('un PDF armado a propósito con una página repetida en su árbol de páginas no se une', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const documento = { formato: 'pdf', bytes: new Uint8Array(Buffer.from(PDF_CON_PAGINA_REPETIDA)) } as const

  await assert.rejects(unirDeclaracionYDocumento(declaracion, documento), {
    name: 'DocumentoIlegible',
    motivo: 'repite páginas',
  })
})

// Como el anterior, pero la página repetida está dentro de un grupo de páginas: el ataque
// real repite así un nodo en cada nivel del árbol.
const PDF_CON_PAGINA_REPETIDA_MAS_ADENTRO = [
  '%PDF-1.4',
  '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
  '2 0 obj << /Type /Pages /Kids [5 0 R] /Count 2 >> endobj',
  '5 0 obj << /Type /Pages /Parent 2 0 R /Kids [3 0 R 3 0 R] /Count 2 >> endobj',
  '3 0 obj << /Type /Page /Parent 5 0 R /MediaBox [0 0 243 153] /Contents 4 0 R >> endobj',
  `4 0 obj << /Length ${CONTENIDO_DE_LA_PAGINA.length} >>`,
  'stream',
  `${CONTENIDO_DE_LA_PAGINA}endstream`,
  'endobj',
  'trailer << /Root 1 0 R /Size 6 >>',
  '%%EOF',
].join('\n')

test('un PDF que repite una página dentro de un grupo de páginas (más adentro del árbol) no se une', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const bytes = new Uint8Array(Buffer.from(PDF_CON_PAGINA_REPETIDA_MAS_ADENTRO))

  await assert.rejects(unirDeclaracionYDocumento(declaracion, { formato: 'pdf', bytes }), {
    name: 'DocumentoIlegible',
    motivo: 'repite páginas',
  })
})

test('una página del documento cuyo contenido descomprimido pasa de 2 MB no se une', async () => {
  // Un PDF de pocos KB cuyas órdenes de dibujo, comprimidas, se inflan a más de 2 MB. Con
  // 10 MB comprimidos, la revisión de seguridad llegó a unos 10 GB.
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const pesado = await PDFDocument.create()
  const ordenes = pesado.context.flateStream(new Uint8Array(2 * 1024 * 1024 + 1).fill(0x20))
  pesado.addPage([...CARA_DEL_DNI]).node.set(PDFName.of('Contents'), pesado.context.register(ordenes))
  const documento = { formato: 'pdf', bytes: await pesado.save() } as const

  await assert.rejects(unirDeclaracionYDocumento(declaracion, documento), {
    name: 'DocumentoIlegible',
    motivo: 'tiene una página demasiado pesada',
  })
})

test('una página con varias partes que juntas pasan de 2 MB no se une', async () => {
  // Cada parte, de 1,5 MB descomprimida, pasa sola; el tope es para toda la página.
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const pesado = await PDFDocument.create()
  const parte = () =>
    pesado.context.register(pesado.context.flateStream(new Uint8Array(1.5 * 1024 * 1024).fill(0x20)))
  pesado.addPage([...CARA_DEL_DNI]).node.set(PDFName.of('Contents'), pesado.context.obj([parte(), parte()]))
  const documento = { formato: 'pdf', bytes: await pesado.save() } as const

  await assert.rejects(unirDeclaracionYDocumento(declaracion, documento), {
    name: 'DocumentoIlegible',
    motivo: 'tiene una página demasiado pesada',
  })
})

test('una foto PNG de más de 16 megapíxeles no se une; una de 12, como la de un celular, sí', async () => {
  // Para dibujarla, pdf-lib lleva cada píxel a memoria, tres veces: un PNG de 2,6 MB que
  // dice medir 30.000 × 30.000 píxeles pide varios GB. El JPG no se descomprime.
  const declaracion = await pdfFicticio(HOJA_CARTA)

  const conDoce = await unirDeclaracionYDocumento(declaracion, { formato: 'png', bytes: pngLiso(4000, 3000) })

  assert.deepEqual(await hojasDe(conDoce), [hojaCarta(0), hojaCarta(1)])
  await assert.rejects(
    unirDeclaracionYDocumento(declaracion, { formato: 'png', bytes: pngLiso(4001, 4000) }),
    { name: 'DocumentoIlegible', motivo: 'es una foto de más de 16 megapíxeles' },
  )
})

test('una foto PNG que esconde una segunda cabecera con más de 16 megapíxeles no se une', async () => {
  // pdf-lib lee todas las cabeceras del PNG y se queda con la última.
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const escondida = pngConMedidaEscondida(4001, 4000)

  await assert.rejects(unirDeclaracionYDocumento(declaracion, { formato: 'png', bytes: escondida }), {
    name: 'DocumentoIlegible',
    motivo: 'es una foto de más de 16 megapíxeles',
  })
})

test('una foto PNG con bytes de más después del cierre sí se une (pdf-lib no los lee)', async () => {
  const declaracion = await pdfFicticio(HOJA_CARTA)
  const conBytesDeMas = new Uint8Array([...pngLiso(40, 30), 0, 0, 0])

  const unido = await unirDeclaracionYDocumento(declaracion, { formato: 'png', bytes: conBytesDeMas })

  assert.deepEqual(await hojasDe(unido), [hojaCarta(0), hojaCarta(1)])
})

test('una foto PNG animada no se une', async () => {
  // pdf-lib guarda una copia completa de la foto por cada cuadro de la animación: unos
  // cuadros chicos sobre una foto de 4000 × 4000 piden varios GB. Un DNI no es animado.
  const declaracion = await pdfFicticio(HOJA_CARTA)

  await assert.rejects(
    unirDeclaracionYDocumento(declaracion, { formato: 'png', bytes: pngAnimado(40, 30) }),
    { name: 'DocumentoIlegible', motivo: 'es una foto animada' },
  )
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
