// Lo que se guarda de cada archivo que sube el egresado (H6): su nombre en la
// carpeta privada de Drive y su fila en la pestaña "Documentos subidos" de
// BD_Inscripciones.
import type { CualDocumento, Formato } from './revisar-archivo.ts'

const PREFIJOS_DEL_NOMBRE: Readonly<Record<CualDocumento, string>> = {
  documentoDeIdentidad: 'documento-de-identidad',
  firma: 'firma',
}

// Un nombre interno, sin el documento ni el nombre del egresado: quien vea la
// carpeta no sabe de quién es cada archivo. La fila de "Documentos subidos" lo une
// con el egresado. codigo es un código al azar.
export function nombreDelArchivo(cual: CualDocumento, formato: Formato, codigo: string): string {
  return `${PREFIJOS_DEL_NOMBRE[cual]}-${codigo}.${formato}`
}
