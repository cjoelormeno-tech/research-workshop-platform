// La pestaña "Declaraciones juradas" de BD_Inscripciones, donde la app anota cada
// aceptación de la DJ (H5): una fila por aceptación.
import { filaBajoSusTitulos } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Declaraciones juradas'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DE_LA_FECHA = 'Fecha de aceptación'

// La fila que se agrega cuando el egresado acepta.
export function filaDeLaDeclaracion(
  titulos: readonly unknown[],
  documento: string,
  fecha: Date,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    { [TITULO_DEL_DOCUMENTO]: documento, [TITULO_DE_LA_FECHA]: fecha },
    NOMBRE_DE_LA_HOJA,
  )
}
