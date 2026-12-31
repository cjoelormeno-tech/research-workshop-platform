// Los correos diarios que salen una sola vez: cada uno se anota en su pestaña para no
// repetirlo (H12 y H13).
import type { Correo } from '../correos/correo.ts'
import { agregarFilaComoTexto } from './compartido.ts'
import { enviarCorreo, sinDirecciones } from './correo.ts'

type Pestana = GoogleAppsScript.Spreadsheet.Sheet

// Se llama con el candado puesto. Se anota antes de enviar: cualquiera puede llamar a la
// función que los envía, y si la hoja no guardara las filas, cada llamada repetiría el correo.
// Si una fila o el correo fallan, se borran las que quedaron y se intenta en la siguiente
// ejecución, casi siempre la de mañana.
export function anotarYEnviar(
  pestana: Pestana,
  filasBajoSusTitulos: (titulos: readonly unknown[]) => readonly unknown[][],
  correo: Correo,
): void {
  const [titulos = []] = pestana.getDataRange().getValues()
  const filas = filasBajoSusTitulos(titulos)
  const nombre = pestana.getName()
  const primeraFila = pestana.getLastRow() + 1
  let anotadas = 0
  try {
    for (const fila of filas) {
      agregarFilaComoTexto(pestana, fila)
      anotadas += 1
    }
    // Sheets rechaza una fila recién al aplicar los cambios.
    SpreadsheetApp.flush()
    enviarCorreo(correo)
  } catch (error) {
    if (anotadas > 0) borrarDesde(pestana, nombre, primeraFila, anotadas)
    throw error
  }
}

// Si tampoco se puede, alguien tiene que hacerlo a mano: con la fila puesta, ese correo ya no
// saldría. Vaciarla y no borrarla: al borrar una, las de abajo cambian de número.
function borrarDesde(pestana: Pestana, nombre: string, primeraFila: number, anotadas: number): void {
  try {
    const cuantas = pestana.getLastRow() - primeraFila + 1
    if (cuantas > 0) pestana.deleteRows(primeraFila, cuantas)
    // Sheets también puede rechazar el borrado recién al aplicar los cambios.
    SpreadsheetApp.flush()
  } catch (error) {
    const filas = Array.from({ length: anotadas }, (_, i) => primeraFila + i).join(', ')
    console.error(
      `Vacía a mano estas filas de "${nombre}", o su correo no saldrá: ${filas}.`,
      sinDirecciones(String(error)),
    )
  }
}
