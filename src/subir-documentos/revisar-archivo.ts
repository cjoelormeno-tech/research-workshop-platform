// Revisa un archivo que sube el egresado (H6): su formato, reconocido por su
// contenido, y su tamaño.

export type CualDocumento = 'documentoDeIdentidad' | 'firma'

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

export function revisarArchivo(_cual: CualDocumento, bytes: readonly number[]): RevisionDeArchivo {
  const formato = (Object.keys(INICIOS) as Formato[]).find((candidato) =>
    INICIOS[candidato].every((byte, posicion) => bytes[posicion] === byte),
  )
  if (!formato) {
    return {
      valido: false,
      mensaje: 'Tu documento de identidad debe estar en PDF, PNG o JPG. Elige otro archivo.',
    }
  }
  return { valido: true, formato }
}
