// La pestaña "Ingresos" de BD_Inscripciones (H13): una fila cada vez que entra a la app un
// egresado que puede inscribirse y aún no se preinscribe. Así se sabe quién se quedó en el
// primer paso, que no deja otro rastro.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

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

export function leerIngresos(hoja: Hoja): { documento: string; fecha: Date }[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  const fecha = columnaConTitulo(titulos, TITULO_DE_LA_FECHA, NOMBRE_DE_LA_HOJA)
  return filas.map((fila) => ({
    documento: documentoDeLaCelda(fila[documento]),
    fecha: new Date(fila[fecha] as Date),
  }))
}
