// La pestaña "Ingresos" de BD_Inscripciones (H13): una fila cada vez que entra a la app un
// egresado que puede inscribirse y aún no se preinscribe. Así se sabe quién se quedó en el
// primer paso, que no deja otro rastro.
import { fechasDeCadaFila, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { FechaDeUnDocumento, Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Ingresos'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DE_LA_FECHA = 'Fecha'

export function filaDelIngreso(titulos: readonly unknown[], documento: string, fecha: Date): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    { [TITULO_DEL_DOCUMENTO]: documento, [TITULO_DE_LA_FECHA]: fecha },
    NOMBRE_DE_LA_HOJA,
  )
}

export function leerIngresos(hoja: Hoja): FechaDeUnDocumento[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  return fechasDeCadaFila(titulos, filas, TITULO_DEL_DOCUMENTO, TITULO_DE_LA_FECHA, NOMBRE_DE_LA_HOJA)
}
