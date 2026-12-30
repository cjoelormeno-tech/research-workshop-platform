// Los correos diarios que salen una sola vez: cada uno se anota en su pestaña para no
// repetirlo (H12 y H13).
import type { Correo } from '../correos/correo.ts'
import { agregarFilaComoTexto } from './compartido.ts'
import { enviarCorreo } from './correo.ts'

type Pestana = GoogleAppsScript.Spreadsheet.Sheet

// Se llama con el candado puesto. Se anota antes de enviar: cualquiera puede llamar a la
// función que los envía, y si la hoja no guardara las filas, cada llamada repetiría el correo.
// Si una fila o el correo fallan, se borran las que quedaron y toca otra vez mañana.
export function anotarYEnviar(
  pestana: Pestana,
  filasBajoSusTitulos: (titulos: readonly unknown[]) => readonly unknown[][],
  correo: Correo,
): void {
  const [titulos = []] = pestana.getDataRange().getValues()
  const filas = filasBajoSusTitulos(titulos)
  const nombre = pestana.getName()
  const primeraFila = pestana.getLastRow() + 1
  try {
    for (const fila of filas) agregarFilaComoTexto(pestana, fila)
    // Sheets rechaza una fila recién al aplicar los cambios.
    SpreadsheetApp.flush()
    enviarCorreo(correo)
  } catch (error) {
    borrarDesde(pestana, nombre, primeraFila, filas.length)
    throw error
  }
}

// Si tampoco se puede, alguien tiene que hacerlo a mano: con la fila puesta, ese correo ya no
// saldría.
function borrarDesde(pestana: Pestana, nombre: string, primeraFila: number, anotadas: number): void {
  try {
    const cuantas = pestana.getLastRow() - primeraFila + 1
    if (cuantas > 0) pestana.deleteRows(primeraFila, cuantas)
  } catch (error) {
    const filas = Array.from({ length: anotadas }, (_, i) => primeraFila + i).join(', ')
    console.error(
      `Borra a mano estas filas de "${nombre}", o su correo no saldrá: ${filas}.`,
      String(error),
    )
  }
}
