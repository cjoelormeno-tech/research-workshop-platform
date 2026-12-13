// Lo que se guarda de cada archivo que sube el egresado (H6): su nombre en la
// carpeta privada de Drive y su fila en la pestaña "Documentos subidos" de
// BD_Inscripciones.
import { filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { CualDocumento, Formato } from './revisar-archivo.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Documentos subidos'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DE_CUAL = 'Documento'
const TITULO_DEL_ARCHIVO = 'ID del archivo'
const TITULO_DE_LA_FECHA = 'Fecha de subida'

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

// Cómo se lee cada archivo en la columna Documento.
const NOMBRES_EN_LA_HOJA: Readonly<Record<CualDocumento, string>> = {
  documentoDeIdentidad: 'Documento de identidad',
  firma: 'Firma',
}

// La fila que se agrega cada vez que el egresado sube un archivo: documento es su
// número de documento, idDelArchivo el ID del archivo en Drive.
export function filaDelDocumentoSubido(
  titulos: readonly unknown[],
  documento: string,
  cual: CualDocumento,
  idDelArchivo: string,
  fecha: Date,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULO_DEL_DOCUMENTO]: documento,
      [TITULO_DE_CUAL]: NOMBRES_EN_LA_HOJA[cual],
      [TITULO_DEL_ARCHIVO]: idDelArchivo,
      [TITULO_DE_LA_FECHA]: fecha,
    },
    NOMBRE_DE_LA_HOJA,
  )
}
