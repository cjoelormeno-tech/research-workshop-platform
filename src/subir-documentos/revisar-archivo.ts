// Revisa un archivo que sube el egresado (H6): su formato, reconocido por su
// contenido, y su tamaño.

export type CualDocumento = 'documentoDeIdentidad' | 'firma'
// Además de los del egresado, el recibo (H9) y la captura de una deuda (H9b) que sube Pagos, y
// la captura del pago que sube el egresado (H10).
export type ArchivoQueSeRevisa = CualDocumento | 'recibo' | 'capturaDeDeuda' | 'comprobanteDePago'

export type Formato = 'pdf' | 'png' | 'jpg'

export type RevisionDeArchivo =
  | { readonly valido: true; readonly formato: Formato }
  | { readonly valido: false; readonly mensaje: string }

// Los primeros bytes con que empieza cada formato (su "firma" de archivo). Por ellos
// se reconoce el formato, y no por el nombre, que cualquiera puede cambiar.
const INICIOS: Readonly<Record<Formato, readonly number[]>> = {
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpg: [0xff, 0xd8, 0xff],
}

// La firma va incrustada en el PDF de la DJ (H7): tiene que ser una imagen.
const FORMATOS_PERMITIDOS: Readonly<Record<ArchivoQueSeRevisa, readonly Formato[]>> = {
  documentoDeIdentidad: ['pdf', 'png', 'jpg'],
  firma: ['png', 'jpg'],
  recibo: ['pdf', 'png', 'jpg'],
  capturaDeDeuda: ['pdf', 'png', 'jpg'],
  comprobanteDePago: ['png', 'jpg'],
}

const MENSAJES_DE_FORMATO: Readonly<Record<ArchivoQueSeRevisa, string>> = {
  documentoDeIdentidad: 'Tu documento de identidad debe estar en PDF, PNG o JPG. Elige otro archivo.',
  firma: 'Tu firma debe ser una imagen PNG o JPG. Elige otro archivo.',
  recibo: 'El recibo debe estar en PDF, PNG o JPG. Elige otro archivo.',
  capturaDeDeuda: 'La captura debe estar en PDF, PNG o JPG. Elige otro archivo.',
  comprobanteDePago: 'La captura de tu pago debe ser una imagen PNG o JPG. Elige otro archivo.',
}

// 10 MB como los muestran la mayoría de las computadoras: 10 × 1024 × 1024 bytes.
export const BYTES_MAXIMOS_POR_ARCHIVO = 10 * 1024 * 1024

const MENSAJE_ARCHIVO_VACIO = 'El archivo está vacío. Elige otro archivo.'
const MENSAJE_ARCHIVO_PESADO =
  'El archivo pesa más de 10 MB. Elige uno más liviano, por ejemplo una foto con menos resolución.'

export function revisarArchivo(
  cual: ArchivoQueSeRevisa,
  bytes: ArrayLike<number>,
): RevisionDeArchivo {
  if (bytes.length === 0) return { valido: false, mensaje: MENSAJE_ARCHIVO_VACIO }
  if (bytes.length > BYTES_MAXIMOS_POR_ARCHIVO) {
    return { valido: false, mensaje: MENSAJE_ARCHIVO_PESADO }
  }
  const formato = FORMATOS_PERMITIDOS[cual].find((candidato) =>
    empiezaCon(bytes, INICIOS[candidato]),
  )
  if (!formato) return { valido: false, mensaje: MENSAJES_DE_FORMATO[cual] }
  return { valido: true, formato }
}

// Apps Script entrega los bytes con signo (de -128 a 127): 255 llega como -1. Un
// archivo más corto que el inicio no empieza con él (ningún inicio lleva el byte 0).
function empiezaCon(bytes: ArrayLike<number>, inicio: readonly number[]): boolean {
  return inicio.every((byte, posicion) => ((bytes[posicion] ?? 0) & 0xff) === byte)
}
