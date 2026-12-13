// La pestaña "Declaraciones juradas" de BD_Inscripciones, donde la app anota cada
// aceptación de la DJ (H5): una fila por aceptación.
import { filaBajoSusTitulos } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Declaraciones juradas'

// La fila que se agrega cuando el egresado acepta.
export function filaDeLaDeclaracion(
  titulos: readonly unknown[],
  documento: string,
  fecha: Date,
  direccion: string,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    { ID: documento, 'Fecha de aceptación': fecha, Dirección: direccion },
    NOMBRE_DE_LA_HOJA,
  )
}
