// Las medidas en píxeles de la imagen de la firma (H16), para achicarla en la DJ sin
// deformarla. Se leen de la cabecera del archivo, sin abrir la imagen.
export type MedidasDeLaImagen = { readonly ancho: number; readonly alto: number }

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
  for (let posicion = 2; posicion + 9 <= bytes.length; ) {
    if (bytes[posicion] !== 0xff) return undefined
    const tipo = bytes[posicion + 1] ?? 0
    if (esMarcaDeCuadro(tipo)) {
      return { ancho: imagen.getUint16(posicion + 7), alto: imagen.getUint16(posicion + 5) }
    }
    posicion += 2 + imagen.getUint16(posicion + 2)
  }
  return undefined
}

function esMarcaDeCuadro(tipo: number): boolean {
  return tipo >= 0xc0 && tipo <= 0xcf && tipo !== 0xc4 && tipo !== 0xc8 && tipo !== 0xcc
}
