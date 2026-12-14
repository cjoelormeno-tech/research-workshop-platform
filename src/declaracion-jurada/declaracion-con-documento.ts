// El PDF único que guarda la USMP (H7b, Joel, 14/12): la DJ firmada y, en la hoja que
// sigue, el documento de identidad del egresado por ambas caras.
import { PDFDocument } from 'pdf-lib'

import type { Formato } from '../subir-documentos/revisar-archivo.ts'

// Las dos caras del documento (Joel, 14/12: "ID ambas caras en la hoja 2").
const CARAS_POR_HOJA = 2

// El documento de identidad tal como lo subió el egresado (H6).
export type DocumentoDeIdentidad = { readonly formato: Formato; readonly bytes: Uint8Array }

export async function unirDeclaracionYDocumento(
  declaracion: Uint8Array,
  documento: DocumentoDeIdentidad,
): Promise<Uint8Array> {
  const unido = await PDFDocument.load(declaracion)
  // Las hojas del documento, del tamaño de las de la DJ.
  const medidaDeLaHoja = unido.getPage(0).getSize()
  const { width, height } = medidaDeLaHoja
  if (documento.formato !== 'pdf') {
    const foto =
      documento.formato === 'jpg'
        ? await unido.embedJpg(documento.bytes)
        : await unido.embedPng(documento.bytes)
    const [lugar] = lugaresEnLaHoja(medidaDeLaHoja, [foto])
    unido.addPage([width, height]).drawImage(foto, lugar)
    return unido.save()
  }
  const original = await PDFDocument.load(documento.bytes)
  const paginas = await unido.embedPdf(original, original.getPageIndices())
  for (const par of deADos(paginas)) {
    const hoja = unido.addPage([width, height])
    const lugares = lugaresEnLaHoja(medidaDeLaHoja, par)
    par.forEach((pagina, posicion) => hoja.drawPage(pagina, lugares[posicion]))
  }
  return unido.save()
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
