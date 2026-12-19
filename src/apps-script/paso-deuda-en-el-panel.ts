// H9b: desde el panel de pagos, el asistente marca "con deuda" a un preinscrito, con la
// captura de SAP, y el egresado recibe el aviso. Solo las cuentas de Pagos.
import { cuentaDePagos, SIN_ACCESO } from './paso-panel-de-pagos.ts'

type RespuestaDeLaMarca = { readonly marcado: boolean; readonly mensaje: string }

export function marcarDeuda(_datos: unknown): RespuestaDeLaMarca {
  const propiedades = PropertiesService.getScriptProperties()
  if (cuentaDePagos(propiedades) === null) return { marcado: false, mensaje: SIN_ACCESO.mensaje }
  return { marcado: false, mensaje: '' }
}
