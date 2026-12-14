// Ayudantes de pruebas para armar y leer PDF ficticios (H7b), con pdf-lib.
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib'
import type { PDFPage } from 'pdf-lib'

export type Medida = readonly [ancho: number, alto: number]

// En puntos (1/72 de pulgada), como mide las hojas un PDF: una cara del DNI mide
// 85,6 × 54 mm.
export const CARA_DEL_DNI: Medida = [243, 153]

// Un PDF ficticio con una página de cada medida, cada una con un rectángulo dibujado.
export async function pdfFicticio(...paginas: Medida[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  for (const [ancho, alto] of paginas) {
    pdf.addPage([ancho, alto]).drawRectangle({ x: 10, y: 10, width: ancho / 2, height: alto / 2 })
  }
  return pdf.save()
}

// Lo que se ve de cada hoja de un PDF: su medida y cuántos dibujos traídos de otro
// archivo (páginas de un PDF o imágenes) lleva.
export async function hojasDe(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes)
  return pdf.getPages().map((hoja) => ({
    medida: [Math.round(hoja.getWidth()), Math.round(hoja.getHeight())],
    dibujosTraidos: dibujosTraidos(hoja),
  }))
}

function dibujosTraidos(hoja: PDFPage): number {
  return hoja.node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict)?.keys().length ?? 0
}
