// La pestaña "Recordatorios" de BD_Inscripciones (H12): una fila por recordatorio de pago
// enviado, para que cada uno salga una sola vez por egresado.
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Recordatorios'
const TITULO_DEL_DOCUMENTO = 'ID'
const TITULO_DEL_RECORDATORIO = 'Recordatorio'
const TITULO_DE_LA_FECHA = 'Fecha'
// El de los 3 días. T2.2 y T2.3 (H14) irán en la misma pestaña.
const PRIMER_RECORDATORIO = 'T2.1'

export function filaDelPrimerRecordatorio(
  titulos: readonly unknown[],
  documento: string,
  fecha: Date,
): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULO_DEL_DOCUMENTO]: documento,
      [TITULO_DEL_RECORDATORIO]: PRIMER_RECORDATORIO,
      [TITULO_DE_LA_FECHA]: fecha,
    },
    NOMBRE_DE_LA_HOJA,
  )
}

// Los documentos de quienes ya recibieron algún recordatorio.
export function documentosConRecordatorio(hoja: Hoja): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columna = columnaConTitulo(titulos, TITULO_DEL_DOCUMENTO, NOMBRE_DE_LA_HOJA)
  return new Set(filas.map((fila) => documentoDeLaCelda(fila[columna])))
}
