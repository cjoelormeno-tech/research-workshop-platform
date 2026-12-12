// Lee la pestaña Deudas de BD_Inscripciones, donde el asistente de pagos marca
// por adelantado a quién encontró una deuda en SAP. Recibe la hoja de Google
// Sheets (en las pruebas, un doble en memoria).
import { columnaConTitulo, documentoDeLaCelda } from './bd-egresados.ts'
import type { Hoja } from './bd-egresados.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Deudas'
const TITULOS = { documento: 'ID', deuda: 'Deuda' } as const
// La celda "Deuda" tiene una lista desplegable: "con deuda" o "sin deuda".
const CON_DEUDA = 'con deuda'

// Si falta una columna, falla: si no, nadie quedaría marcado y las deudas se
// ignorarían sin aviso.
export function leerDocumentosConDeuda(hoja: Hoja): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = columnaConTitulo(titulos, TITULOS.documento, NOMBRE_DE_LA_HOJA)
  const deuda = columnaConTitulo(titulos, TITULOS.deuda, NOMBRE_DE_LA_HOJA)
  return new Set(
    filas
      .filter((fila) => marcaDeLaCelda(fila[deuda]) === CON_DEUDA)
      .map((fila) => documentoDeLaCelda(fila[documento])),
  )
}

// Una marca escrita a mano ("Con deuda", "con deuda ") vale igual que la de la lista.
function marcaDeLaCelda(celda: unknown): string {
  return String(celda).trim().toLowerCase()
}
