// Lo que comparten las lecturas y escrituras de Google Sheets (BD_Egresados,
// BD_Calendario y las pestañas Deudas, Datos actualizados y Declaraciones juradas):
// la forma de la hoja, la búsqueda de columnas por título, la lectura del número de
// documento y el armado de una fila bajo sus títulos.
import { normalizarDocumento } from '../ingreso/reconocer-egresado.ts'

export type Hoja = {
  getDataRange(): { getValues(): unknown[][] }
  getParent(): { getSpreadsheetTimeZone(): string }
}

// nombreDeLaHoja completa la frase "A ... le falta la columna".
export function columnaConTitulo(
  titulos: readonly unknown[],
  titulo: string,
  nombreDeLaHoja: string,
): number {
  const columna = titulos.indexOf(titulo)
  if (columna === -1) {
    throw new Error(`A ${nombreDeLaHoja} le falta la columna "${titulo}". Revisa la fila de títulos.`)
  }
  return columna
}

// La fila que se agrega a una pestaña: cada valor bajo su título, para que no
// importe el orden de las columnas. Las columnas sin valor quedan vacías.
export function filaBajoSusTitulos(
  titulos: readonly unknown[],
  valoresPorTitulo: Readonly<Record<string, unknown>>,
  nombreDeLaHoja: string,
): unknown[] {
  const fila: unknown[] = titulos.map(() => '')
  for (const [titulo, valor] of Object.entries(valoresPorTitulo)) {
    fila[columnaConTitulo(titulos, titulo, nombreDeLaHoja)] = valor
  }
  return fila
}

export type FechaDeUnDocumento = {
  // El número de documento del egresado.
  readonly documento: string
  readonly fecha: Date
}

// De cada fila, el documento y la fecha: sirve a las pestañas que anotan cuándo hizo algo
// cada egresado. Una fila sin documento (vaciada a mano) no es de nadie.
export function fechasDeCadaFila(
  titulos: readonly unknown[],
  filas: readonly unknown[][],
  tituloDelDocumento: string,
  tituloDeLaFecha: string,
  nombreDeLaHoja: string,
): FechaDeUnDocumento[] {
  const documento = columnaConTitulo(titulos, tituloDelDocumento, nombreDeLaHoja)
  const fecha = columnaConTitulo(titulos, tituloDeLaFecha, nombreDeLaHoja)
  return filas
    .map((fila) => ({
      documento: documentoDeLaCelda(fila[documento]),
      fecha: new Date(fila[fecha] as Date),
    }))
    .filter((leida) => leida.documento !== '')
}

const DIGITOS_DEL_DNI = 8

// Una columna con formato de número pierde los ceros iniciales del DNI
// (00000007 llega como 7): se reponen hasta los 8 dígitos.
export function documentoDeLaCelda(celda: unknown): string {
  if (typeof celda === 'number') return String(celda).padStart(DIGITOS_DEL_DNI, '0')
  return normalizarDocumento(String(celda))
}
