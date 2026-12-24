// Las medidas en píxeles de la imagen de la firma (H16), para achicarla en la DJ sin
// deformarla. Se leen de la cabecera del archivo, sin abrir la imagen.
// girada: la foto se guardó acostada y sus datos EXIF piden verla de pie (o al revés).
export type MedidasDeLaImagen = {
  readonly ancho: number
  readonly alto: number
  readonly girada?: true
}

// La etiqueta EXIF de la orientación. De 5 a 8, la foto se ve girada un cuarto de vuelta.
const ETIQUETA_DE_ORIENTACION = 0x0112
const MARCA_DE_DATOS_EXIF = 0xe1

export function medidasDeLaImagen(bytes: Uint8Array): MedidasDeLaImagen | undefined {
  const medidas = medidasDeLaCabecera(bytes)
  // Con 0, la DJ calcularía un tamaño imposible: mejor como si no se pudiera leer.
  return medidas && medidas.ancho > 0 && medidas.alto > 0 ? medidas : undefined
}

function medidasDeLaCabecera(bytes: Uint8Array): MedidasDeLaImagen | undefined {
  const imagen = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (esPng(bytes)) return { ancho: imagen.getUint32(16), alto: imagen.getUint32(20) }
  if (esJpg(bytes)) return medidasDelJpg(bytes, imagen)
  return undefined
}

// Un PNG empieza con 8 bytes fijos y su primer trozo es la cabecera (IHDR): largo (4
// bytes), tipo (4), ancho (4) y alto (4).
function esPng(bytes: Uint8Array): boolean {
  const tipoDelPrimerTrozo = String.fromCharCode(...bytes.subarray(12, 16))
  return bytes[0] === 0x89 && bytes[1] === 0x50 && tipoDelPrimerTrozo === 'IHDR' && bytes.length >= 24
}

function esJpg(bytes: Uint8Array): boolean {
  return bytes[0] === 0xff && bytes[1] === 0xd8
}

// Un JPG es una fila de marcas: 0xFF, el tipo (1 byte), el largo (2, que se cuenta a sí
// mismo) y los datos. La marca de cuadro (SOF) trae la precisión (1), el alto (2) y el
// ancho (2). Las marcas 0xC4 (tablas), 0xC8 y 0xCC no son de cuadro.
function medidasDelJpg(bytes: Uint8Array, imagen: DataView): MedidasDeLaImagen | undefined {
  let girada = false
  for (let posicion = 2; posicion + 9 <= bytes.length; ) {
    if (bytes[posicion] !== 0xff) return undefined
    const tipo = bytes[posicion + 1] ?? 0
    const fin = Math.min(bytes.length, posicion + 2 + imagen.getUint16(posicion + 2))
    if (tipo === MARCA_DE_DATOS_EXIF) girada ||= pideVerseGirada(bytes, posicion + 4, fin)
    if (esMarcaDeCuadro(tipo)) {
      const medidas = { ancho: imagen.getUint16(posicion + 7), alto: imagen.getUint16(posicion + 5) }
      return girada ? { ...medidas, girada: true } : medidas
    }
    posicion = fin
  }
  return undefined
}

// Los datos EXIF: "Exif", dos ceros y un bloque TIFF. El TIFF dice el orden de sus bytes
// ("II" o "MM"), el número 42 y dónde empieza su lista de datos: cuántos trae (2 bytes) y
// cada uno en 12 (etiqueta, tipo, cantidad y valor). Se lee solo dentro de la marca.
function pideVerseGirada(bytes: Uint8Array, inicio: number, fin: number): boolean {
  const tiff = inicio + 6
  if (String.fromCharCode(...bytes.subarray(inicio, tiff)) !== 'Exif\0\0' || tiff + 8 > fin) {
    return false
  }
  const orden = String.fromCharCode(...bytes.subarray(tiff, tiff + 2))
  if (orden !== 'II' && orden !== 'MM') return false
  const alReves = orden === 'II'
  const datos = new DataView(bytes.buffer, bytes.byteOffset + tiff, fin - tiff)
  const lista = datos.getUint32(4, alReves)
  if (lista + 2 > datos.byteLength) return false
  for (let i = 0; i < datos.getUint16(lista, alReves); i++) {
    const dato = lista + 2 + i * 12
    if (dato + 12 > datos.byteLength) return false
    if (datos.getUint16(dato, alReves) === ETIQUETA_DE_ORIENTACION) {
      const orientacion = datos.getUint16(dato + 8, alReves)
      return orientacion >= 5 && orientacion <= 8
    }
  }
  return false
}

function esMarcaDeCuadro(tipo: number): boolean {
  return tipo >= 0xc0 && tipo <= 0xcf && tipo !== 0xc4 && tipo !== 0xc8 && tipo !== 0xcc
}
