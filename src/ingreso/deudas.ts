// Lee la pestaña Deudas de BD_Inscripciones, donde el asistente de pagos marca
// por adelantado a quién encontró una deuda en SAP. Recibe la hoja de Google
// Sheets (en las pruebas, un doble en memoria).
import { documentoDeLaCelda } from './bd-egresados.ts'
import type { Hoja } from './bd-egresados.ts'

const TITULOS = { documento: 'ID', deuda: 'Deuda' } as const
// La celda "Deuda" tiene una lista desplegable: "con deuda" o "sin deuda".
const CON_DEUDA = 'con deuda'

export function leerDocumentosConDeuda(hoja: Hoja): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = columnaConTitulo(titulos, TITULOS.documento)
  const deuda = columnaConTitulo(titulos, TITULOS.deuda)
  return new Set(
    filas.filter((fila) => fila[deuda] === CON_DEUDA).map((fila) => documentoDeLaCelda(fila[documento])),
  )
}

// Sin una columna, nadie quedaría marcado y las deudas se ignorarían sin aviso.
function columnaConTitulo(titulos: readonly unknown[], titulo: string): number {
  const columna = titulos.indexOf(titulo)
  if (columna === -1) {
    throw new Error(`A la pestaña Deudas le falta la columna "${titulo}". Revisa la fila de títulos.`)
  }
  return columna
}
