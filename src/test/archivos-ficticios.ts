// Ayudantes de pruebas (H7b): fotos y PDF ficticios del documento de identidad, y cómo
// leer las hojas de un PDF, con pdf-lib.
import { crc32, deflateSync } from 'node:zlib'

import { PDFDict, PDFDocument, PDFName } from 'pdf-lib'
import type { PDFPage } from 'pdf-lib'

export type Medida = readonly [ancho: number, alto: number]

// En puntos (1/72 de pulgada), como mide las hojas un PDF: una cara del DNI mide
// 85,6 × 54 mm.
export const CARA_DEL_DNI: Medida = [243, 153]

// Una foto ficticia de 40 × 30 píxeles, gris, en JPG. Se copia a un Uint8Array propio:
// pdf-lib lee las fotos desde el inicio de su memoria, y un Buffer chico de Node
// comparte la suya con otros.
export const FOTO_JPG = bytesDe(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAeACgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD0iiiigAooooAKKKKACiiigAooooAKKKKAP//Z',
)

// La misma foto en PNG.
export const FOTO_PNG = bytesDe(
  'iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQEAAAgDILV/sMWygp8PFKCT1Id5WcVisVgsFovFYrFYfLLwsAKUvwAPwQAAAABJRU5ErkJggg==',
)

function bytesDe(base64: string): Uint8Array {
  return new Uint8Array(Buffer.from(base64, 'base64'))
}

// Una foto PNG lisa, en blanco y negro, de esa medida en píxeles. Pesa pocos KB aunque
// tenga millones de píxeles: se comprime muy bien.
export function pngLiso(ancho: number, alto: number): Uint8Array {
  return new Uint8Array(Buffer.concat([FIRMA_DE_PNG, ...trozosDePngLiso(ancho, alto)]))
}

// Un PNG armado a propósito: su primera cabecera dice 1 × 1 píxel, pero trae otra, más
// adelante, con la medida de verdad, que es la que usa pdf-lib.
export function pngConMedidaEscondida(ancho: number, alto: number): Uint8Array {
  return new Uint8Array(
    Buffer.concat([FIRMA_DE_PNG, cabeceraDePng(1, 1), ...trozosDePngLiso(ancho, alto)]),
  )
}

// Un PNG animado (APNG): después de la cabecera lleva el trozo acTL, que anuncia los
// cuadros de la animación (aquí uno solo y se repite sin fin).
export function pngAnimado(ancho: number, alto: number): Uint8Array {
  const [cabecera, ...resto] = trozosDePngLiso(ancho, alto)
  const animacion = Buffer.alloc(8)
  animacion.writeUInt32BE(1, 0) // cuántos cuadros
  return new Uint8Array(
    Buffer.concat([FIRMA_DE_PNG, cabecera, trozoDePng('acTL', animacion), ...resto]),
  )
}

const FIRMA_DE_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

// Los trozos de un PNG liso: su cabecera (IHDR), sus píxeles (IDAT) y el cierre (IEND).
function trozosDePngLiso(ancho: number, alto: number): [cabecera: Buffer, ...resto: Buffer[]] {
  const fila = Buffer.alloc(1 + Math.ceil(ancho / 8)) // un byte de filtro y los píxeles
  const pixeles = deflateSync(Buffer.concat(Array.from({ length: alto }, () => fila)))
  return [
    cabeceraDePng(ancho, alto),
    trozoDePng('IDAT', pixeles),
    trozoDePng('IEND', Buffer.alloc(0)),
  ]
}

function cabeceraDePng(ancho: number, alto: number): Buffer {
  const cabecera = Buffer.alloc(13)
  cabecera.writeUInt32BE(ancho, 0)
  cabecera.writeUInt32BE(alto, 4)
  cabecera[8] = 1 // un bit por píxel, en escala de grises (tipo 0)
  return trozoDePng('IHDR', cabecera)
}

// Un trozo de PNG: largo, tipo, datos y su código de control (CRC-32 del tipo y los datos).
function trozoDePng(tipo: string, datos: Buffer): Buffer {
  const largo = Buffer.alloc(4)
  largo.writeUInt32BE(datos.length)
  const tipoYDatos = Buffer.concat([Buffer.from(tipo, 'latin1'), datos])
  const control = Buffer.alloc(4)
  control.writeUInt32BE(crc32(tipoYDatos))
  return Buffer.concat([largo, tipoYDatos, control])
}

// Un PDF mínimo, con una hoja, que dice estar protegido con contraseña (lleva /Encrypt).
export const PDF_CON_CONTRASENA = [
  '%PDF-1.4',
  '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
  '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
  '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 243 153] >> endobj',
  '4 0 obj << /Filter /Standard /V 1 /R 2 /O (x) /U (y) /P -4 >> endobj',
  'trailer << /Root 1 0 R /Encrypt 4 0 R /Size 5 >>',
  '%%EOF',
].join('\n')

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
