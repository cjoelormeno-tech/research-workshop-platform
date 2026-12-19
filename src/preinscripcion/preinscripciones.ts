// La pestaña "Preinscripciones" de BD_Inscripciones, donde la app anota a cada egresado
// que pidió su recibo (H8): una fila por preinscripción.
import { filaBajoSusTitulos } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Preinscripciones'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DE_LA_FECHA = 'Fecha de preinscripción'
const TITULO_DEL_COMPROBANTE = 'Comprobante'

// La fila que se agrega cuando el egresado confirma su preinscripción.
export function filaDeLaPreinscripcion(
  titulos: readonly unknown[],
  documento: string,
  fecha: Date,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULO_DEL_DOCUMENTO]: documento,
      [TITULO_DE_LA_FECHA]: fecha,
      [TITULO_DEL_COMPROBANTE]: 'Boleta',
    },
    NOMBRE_DE_LA_HOJA,
  )
}
