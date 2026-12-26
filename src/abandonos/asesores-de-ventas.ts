// La pestaña "Asesores de ventas" del archivo de BD_Egresados, que Joel mantiene al día
// porque los asesores rotan (H13, P37).
import { columnaConTitulo } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Asesores de ventas'
const TITULO_DEL_CORREO = 'Correo institucional'

export function correosDeLosAsesores(hoja: Hoja): string[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const correo = columnaConTitulo(titulos, TITULO_DEL_CORREO, NOMBRE_DE_LA_HOJA)
  return filas.map((fila) => String(fila[correo]))
}
