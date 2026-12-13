// La pestaña "Declaraciones juradas" de BD_Inscripciones, donde la app anota cada
// aceptación de la DJ (H5): una fila por aceptación.
import { columnaConTitulo } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Declaraciones juradas'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DE_LA_FECHA = 'Fecha de aceptación'
const TITULO_DE_LA_DIRECCION = 'Dirección'

// La fila que se agrega cuando el egresado acepta: cada dato bajo su título, para
// que no importe el orden de las columnas.
export function filaDeLaDeclaracion(
  titulos: readonly unknown[],
  documento: string,
  fecha: Date,
  direccion: string,
): unknown[] {
  const fila: unknown[] = titulos.map(() => '')
  fila[columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)] = documento
  fila[columnaConTitulo(titulos, TITULO_DE_LA_FECHA, NOMBRE_DE_LA_HOJA)] = fecha
  fila[columnaConTitulo(titulos, TITULO_DE_LA_DIRECCION, NOMBRE_DE_LA_HOJA)] = direccion
  return fila
}
