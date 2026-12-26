// Lo que se guarda de cada archivo que sube el egresado (H6): su nombre en la
// carpeta privada de Drive y su fila en la pestaña "Documentos subidos" de
// BD_Inscripciones.
import {
  columnaConTitulo,
  documentoDeLaCelda,
  fechasDeCadaFila,
  filaBajoSusTitulos,
} from '../hojas/hoja.ts'
import type { FechaDeUnDocumento, Hoja } from '../hojas/hoja.ts'
import type { CualDocumento, Formato } from './revisar-archivo.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Documentos subidos'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DE_CUAL = 'Documento'
const TITULO_DEL_ARCHIVO = 'ID del archivo'
const TITULO_DE_LA_FECHA = 'Fecha de subida'

// Los archivos de la carpeta privada: los dos que sube el egresado (H6) y el PDF de
// su DJ, que arma la app (H7).
export type DocumentoGuardado = CualDocumento | 'declaracionJurada'

const PREFIJOS_DEL_NOMBRE: Readonly<Record<DocumentoGuardado, string>> = {
  documentoDeIdentidad: 'documento-de-identidad',
  firma: 'firma',
  declaracionJurada: 'declaracion-jurada',
}

// Un nombre interno, sin el documento ni el nombre del egresado: quien vea la
// carpeta no sabe de quién es cada archivo. La fila de "Documentos subidos" lo une
// con el egresado. codigo es un código al azar.
export function nombreDelArchivo(cual: DocumentoGuardado, formato: Formato, codigo: string): string {
  return `${PREFIJOS_DEL_NOMBRE[cual]}-${codigo}.${formato}`
}

// Cómo se lee cada archivo en la columna Documento.
const NOMBRES_EN_LA_HOJA: Readonly<Record<DocumentoGuardado, string>> = {
  documentoDeIdentidad: 'Documento de identidad',
  firma: 'Firma',
  declaracionJurada: 'Declaración jurada',
}

// La fila que se agrega cada vez que se guarda un archivo: documento es el número de
// documento del egresado, idDelArchivo el ID del archivo en Drive.
export function filaDelDocumentoSubido(
  titulos: readonly unknown[],
  documento: string,
  cual: DocumentoGuardado,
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

// Cuántos archivos (documento de identidad, firma y DJ en PDF) guardó el egresado desde
// ese momento.
export function subidasDesde(hoja: Hoja, documento: string, desde: Date): number {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columnaDelDocumento = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  const columnaDeLaFecha = columnaConTitulo(titulos, TITULO_DE_LA_FECHA, NOMBRE_DE_LA_HOJA)
  return filas.filter((fila) => {
    const fecha = fila[columnaDeLaFecha]
    return (
      documentoDeLaCelda(fila[columnaDelDocumento]) === documento &&
      fecha instanceof Date &&
      fecha.getTime() >= desde.getTime()
    )
  }).length
}

// H13: cuándo subió cada egresado ese tipo de archivo, cada vez que lo subió.
export function leerSubidas(hoja: Hoja, cual: DocumentoGuardado): FechaDeUnDocumento[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columnaDeCual = columnaConTitulo(titulos, TITULO_DE_CUAL, NOMBRE_DE_LA_HOJA)
  const deEseTipo = filas.filter((fila) => fila[columnaDeCual] === NOMBRES_EN_LA_HOJA[cual])
  return fechasDeCadaFila(titulos, deEseTipo, TITULO_DEL_DOCUMENTO, TITULO_DE_LA_FECHA, NOMBRE_DE_LA_HOJA)
}

// El ID en Drive del archivo que vale hoy: el de la última fila de ese egresado y
// ese tipo (las filas están en el orden en que se subieron). undefined si aún no
// subió ninguno.
export function archivoVigente(
  hoja: Hoja,
  documento: string,
  cual: DocumentoGuardado,
): string | undefined {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columnaDelDocumento = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  const columnaDeCual = columnaConTitulo(titulos, TITULO_DE_CUAL, NOMBRE_DE_LA_HOJA)
  const columnaDelArchivo = columnaConTitulo(titulos, TITULO_DEL_ARCHIVO, NOMBRE_DE_LA_HOJA)
  // filter y pop en lugar de findLast, que quizá no exista en el V8 de Apps Script.
  const vigente = filas
    .filter(
      (fila) =>
        documentoDeLaCelda(fila[columnaDelDocumento]) === documento &&
        fila[columnaDeCual] === NOMBRES_EN_LA_HOJA[cual],
    )
    .pop()
  return vigente === undefined ? undefined : String(vigente[columnaDelArchivo])
}
