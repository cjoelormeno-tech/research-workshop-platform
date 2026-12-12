// Lee la pestaña Deudas de BD_Inscripciones, donde el asistente de pagos marca
// por adelantado a quién encontró una deuda en SAP. Recibe la hoja de Google
// Sheets (en las pruebas, un doble en memoria).
import type { Hoja } from './bd-egresados.ts'

const TITULO_DEL_DOCUMENTO = 'ID'

export function leerDocumentosConDeuda(hoja: Hoja): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = titulos.indexOf(TITULO_DEL_DOCUMENTO)
  return new Set(filas.map((fila) => String(fila[documento])))
}
