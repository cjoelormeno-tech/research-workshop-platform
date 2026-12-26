// La pestaña "Asesores de ventas" del archivo de BD_Egresados, que Joel mantiene al día
// porque los asesores rotan (H13, P37).
import { columnaConTitulo } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Asesores de ventas'
const TITULO_DEL_CORREO = 'Correo institucional'

// Si no hay ninguno, falla: si no, nadie se enteraría de que el resumen no le llega a nadie.
export function correosDeLosAsesores(hoja: Hoja): string[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columna = columnaConTitulo(titulos, TITULO_DEL_CORREO, NOMBRE_DE_LA_HOJA)
  const correos = filas.map((fila) => String(fila[columna]).trim()).filter((correo) => correo !== '')
  if (correos.length === 0) throw new Error('La pestaña Asesores de ventas no tiene ningún correo.')
  return correos
}
