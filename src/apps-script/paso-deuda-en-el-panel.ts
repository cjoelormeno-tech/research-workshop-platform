// H9b: desde el panel de pagos, el asistente marca "con deuda" a un preinscrito, con la
// captura de SAP, y el egresado recibe el aviso. Solo las cuentas de Pagos.
import { cuentaDePagos, SIN_ACCESO } from './paso-panel-de-pagos.ts'

// Joel (11/12): sin captura no se puede marcar.
const MENSAJE_SIN_CAPTURA = 'Sube la captura de la deuda en SAP.'

type RespuestaDeLaMarca = { readonly marcado: boolean; readonly mensaje: string }

export function marcarDeuda(datos: unknown): RespuestaDeLaMarca {
  const propiedades = PropertiesService.getScriptProperties()
  if (cuentaDePagos(propiedades) === null) return { marcado: false, mensaje: SIN_ACCESO.mensaje }
  const { contenido } = (datos ?? {}) as Record<string, unknown>
  if (contenido === undefined || contenido === '') {
    return { marcado: false, mensaje: MENSAJE_SIN_CAPTURA }
  }
  return { marcado: false, mensaje: '' }
}
