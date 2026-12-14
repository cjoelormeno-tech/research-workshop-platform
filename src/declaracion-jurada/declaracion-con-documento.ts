// El PDF único que guarda la USMP (H7b, Joel, 14/12): la DJ firmada y, en la hoja que
// sigue, el documento de identidad del egresado por ambas caras.
import {
  decodePDFRawStream,
  ParseSpeeds,
  PDFArray,
  PDFDocument,
  PDFPageLeaf,
  PDFPageTree,
  PDFRawStream,
  PDFRef,
} from 'pdf-lib'
import type { PDFPage } from 'pdf-lib'

import type { Formato } from '../subir-documentos/revisar-archivo.ts'

// Las dos caras del documento (Joel, 14/12: "ID ambas caras en la hoja 2").
const CARAS_POR_HOJA = 2

// El documento de identidad tal como lo subió el egresado (H6).
export type DocumentoDeIdentidad = { readonly formato: Formato; readonly bytes: Uint8Array }

export async function unirDeclaracionYDocumento(
  declaracion: Uint8Array,
  documento: DocumentoDeIdentidad,
): Promise<Uint8Array> {
  const unido = await PDFDocument.load(declaracion, SIN_PAUSAS_AL_LEER)
  try {
    if (documento.formato === 'pdf') await agregarLasPaginas(unido, documento.bytes)
    else await agregarLaFoto(unido, documento)
    // pdf-lib copia las páginas y las fotos recién al guardar: se copian aquí, para saber
    // si el documento se pudo leer.
    await unido.flush()
  } catch (error) {
    if (error instanceof DocumentoIlegible) throw error
    throw new DocumentoIlegible('está dañado', error)
  }
  return unido.save(SIN_PAUSAS_AL_GUARDAR)
}

// H6 reconoce el formato por los primeros bytes, pero el resto del archivo puede estar
// dañado, el PDF protegido con contraseña, o el archivo armado a propósito para hacer
// trabajar sin fin al servidor (revisión de seguridad). Quien llama decide qué hacer sin
// él. motivo es un texto fijo de la app, nunca algo leído del archivo.
export class DocumentoIlegible extends Error {
  name = 'DocumentoIlegible'
  readonly motivo: string

  constructor(motivo: string, causa?: unknown) {
    super('No se pudo leer el documento de identidad para unirlo a la declaración jurada.', {
      cause: causa,
    })
    this.motivo = motivo
  }
}

// Un DNI, un carné o un pasaporte tiene 1 o 2 páginas.
const PAGINAS_MAXIMAS_DEL_DOCUMENTO = 10
// Las órdenes de dibujo de una página, ya descomprimidas: 2 MB como los muestran la
// mayoría de las computadoras, 2 × 1024 × 1024 bytes.
const BYTES_MAXIMOS_DE_CONTENIDO_POR_PAGINA = 2 * 1024 * 1024
// Una foto de celular tiene unos 12 megapíxeles (4000 × 3000).
const PIXELES_MAXIMOS_DE_LA_FOTO = 16_000_000

// pdf-lib hace pausas con setTimeout para no trabar un navegador. Apps Script no tiene
// setTimeout (ni navegador que trabar): se le pide trabajar de una vez.
const SIN_PAUSAS_AL_LEER = { parseSpeed: ParseSpeeds.Fastest }
const SIN_PAUSAS_AL_GUARDAR = { objectsPerTick: Infinity }

async function agregarLaFoto(unido: PDFDocument, foto: DocumentoDeIdentidad): Promise<void> {
  if (foto.formato === 'png') exigirFotoPngMediana(foto.bytes)
  const imagen =
    foto.formato === 'jpg' ? await unido.embedJpg(foto.bytes) : await unido.embedPng(foto.bytes)
  const hoja = agregarHojaComoLaDeLaDeclaracion(unido)
  const [lugar] = lugaresEnLaHoja(hoja.getSize(), [imagen])
  hoja.drawImage(imagen, lugar)
}

// pdf-lib descomprime toda la foto PNG en memoria, con la medida de su última cabecera
// (IHDR). Antes se recorren los trozos del PNG como los recorre pdf-lib: largo (4 bytes),
// tipo (4), datos y código de control (4), hasta el cierre (IEND).
function exigirFotoPngMediana(bytes: Uint8Array): void {
  const png = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let posicion = 8; posicion < bytes.length; ) {
    const largo = png.getUint32(posicion)
    const tipo = String.fromCharCode(...bytes.subarray(posicion + 4, posicion + 8))
    if (tipo === 'IEND') return
    // Sin acTL, pdf-lib no arma los cuadros de una animación.
    if (tipo === 'acTL') throw new DocumentoIlegible('es una foto animada')
    if (tipo === 'IHDR') exigirMedidaMediana(png.getUint32(posicion + 8), png.getUint32(posicion + 12))
    posicion += largo + 12
  }
}

function exigirMedidaMediana(ancho: number, alto: number): void {
  if (ancho * alto > PIXELES_MAXIMOS_DE_LA_FOTO) {
    throw new DocumentoIlegible(`es una foto de más de ${PIXELES_MAXIMOS_DE_LA_FOTO / 1_000_000} megapíxeles`)
  }
}

async function agregarLasPaginas(unido: PDFDocument, documento: Uint8Array): Promise<void> {
  // pdf-lib avisa la contraseña con un error que no se puede distinguir de otros: se le
  // pide abrirlo igual y se pregunta si la tiene.
  const original = await PDFDocument.load(documento, {
    ...SIN_PAUSAS_AL_LEER,
    ignoreEncryption: true,
  })
  if (original.isEncrypted) throw new DocumentoIlegible('tiene contraseña')
  exigirPocasPaginasSinRepetir(original)
  for (const pagina of original.getPages()) exigirContenidoLiviano(pagina)
  const paginas = await unido.embedPdf(original, original.getPageIndices())
  for (const par of deADos(paginas)) {
    const hoja = agregarHojaComoLaDeLaDeclaracion(unido)
    const lugares = lugaresEnLaHoja(hoja.getSize(), par)
    par.forEach((pagina, posicion) => hoja.drawPage(pagina, lugares[posicion]))
  }
}

// pdf-lib cuenta las páginas recorriendo el árbol de páginas del PDF sin notar si un nodo
// se repite: un archivo de 1 KB con un nodo repetido en cada nivel tiene miles de
// "páginas". Antes de dejarlo contar, se recorre aquí, sin repetir nodos y con tope.
function exigirPocasPaginasSinRepetir(original: PDFDocument): void {
  const vistos = new Set<PDFRef>()
  const pendientes = original.catalog.Pages().Kids().asArray()
  let paginas = 0
  for (let referencia = pendientes.pop(); referencia; referencia = pendientes.pop()) {
    if (!(referencia instanceof PDFRef)) throw new DocumentoIlegible('está dañado')
    if (vistos.has(referencia)) throw new DocumentoIlegible('repite páginas')
    vistos.add(referencia)
    const nodo = original.context.lookup(referencia)
    if (nodo instanceof PDFPageTree) pendientes.push(...nodo.Kids().asArray())
    else if (nodo instanceof PDFPageLeaf) paginas += 1
    if (paginas > PAGINAS_MAXIMAS_DEL_DOCUMENTO) {
      throw new DocumentoIlegible(`tiene más de ${PAGINAS_MAXIMAS_DEL_DOCUMENTO} páginas`)
    }
  }
}

// Para dibujar una página traída, pdf-lib descomprime todas sus órdenes de dibujo: unos KB
// comprimidos pueden inflarse a GB. Se descomprimen aquí hasta pasar el tope, que se revisa
// entre bloques comprimidos: un bloque armado a mano se descomprime entero antes (lo que
// queda abierto está en plan.md, "Antes de publicar" de H7b).
// Una página escaneada lleva pocas órdenes: el escaneo va aparte, como imagen.
function exigirContenidoLiviano(pagina: PDFPage): void {
  const contenido = pagina.node.Contents()
  const partes = contenido instanceof PDFArray ? contenido.asArray() : [contenido]
  let bytes = 0
  for (const parte of partes) {
    const flujo = parte === undefined ? undefined : pagina.doc.context.lookup(parte)
    if (!(flujo instanceof PDFRawStream)) continue
    bytes += decodePDFRawStream(flujo).getBytes(BYTES_MAXIMOS_DE_CONTENIDO_POR_PAGINA + 1 - bytes).length
    if (bytes > BYTES_MAXIMOS_DE_CONTENIDO_POR_PAGINA) {
      throw new DocumentoIlegible('tiene una página demasiado pesada')
    }
  }
}

// Las hojas del documento, del tamaño de las de la DJ.
function agregarHojaComoLaDeLaDeclaracion(unido: PDFDocument): PDFPage {
  const { width, height } = unido.getPage(0).getSize()
  return unido.addPage([width, height])
}

// Media pulgada, en puntos (1/72 de pulgada), como mide un PDF.
const MARGEN = 36

type Medida = { readonly width: number; readonly height: number }
type Lugar = Medida & { readonly x: number; readonly y: number }

// Dentro del margen, la hoja se reparte en franjas iguales, una debajo de otra y
// separadas por otro margen: una por dibujo, la primera arriba (en un PDF la altura se
// cuenta desde abajo).
function lugaresEnLaHoja(hoja: Medida, dibujos: readonly Medida[]): Lugar[] {
  const separaciones = (dibujos.length - 1) * MARGEN
  const width = hoja.width - 2 * MARGEN
  const height = (hoja.height - 2 * MARGEN - separaciones) / dibujos.length
  return dibujos.map((dibujo, posicion) => {
    const franjasDebajo = dibujos.length - 1 - posicion
    const franja = { x: MARGEN, y: MARGEN + franjasDebajo * (height + MARGEN), width, height }
    return centradoEn(franja, dibujo)
  })
}

// El lugar más grande donde el dibujo entra completo en el espacio, sin deformarse y
// centrado.
function centradoEn(espacio: Lugar, dibujo: Medida): Lugar {
  const escala = Math.min(espacio.width / dibujo.width, espacio.height / dibujo.height)
  const width = dibujo.width * escala
  const height = dibujo.height * escala
  return {
    x: espacio.x + (espacio.width - width) / 2,
    y: espacio.y + (espacio.height - height) / 2,
    width,
    height,
  }
}

// Las dos caras van en la misma hoja; si hubiera más páginas, siguen de dos en dos.
function deADos<T>(elementos: readonly T[]): T[][] {
  const pares: T[][] = []
  for (let inicio = 0; inicio < elementos.length; inicio += CARAS_POR_HOJA) {
    pares.push(elementos.slice(inicio, inicio + CARAS_POR_HOJA))
  }
  return pares
}
