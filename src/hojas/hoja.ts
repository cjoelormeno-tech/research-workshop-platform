// Lo que comparten las lecturas de Google Sheets (BD_Egresados, BD_Calendario y las
// pestañas Deudas y Datos actualizados): la forma de la hoja, la búsqueda de
// columnas por título y la lectura del número de documento.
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

const DIGITOS_DEL_DNI = 8

// Una columna con formato de número pierde los ceros iniciales del DNI
// (00000007 llega como 7): se reponen hasta los 8 dígitos.
export function documentoDeLaCelda(celda: unknown): string {
  if (typeof celda === 'number') return String(celda).padStart(DIGITOS_DEL_DNI, '0')
  return normalizarDocumento(String(celda))
}
