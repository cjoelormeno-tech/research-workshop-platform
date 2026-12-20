// H10: el egresado con recibo sube la captura de su pago (el "comprobante de pago"), para
// que Pagos la valide (H11).
import { documentoDeLaSesion, MENSAJE_SESION_VENCIDA } from './sesion.ts'

type RespuestaDeSubida =
  | { readonly subido: true; readonly mensaje: string }
  | { readonly subido: false; readonly mensaje: string; readonly sesionVencida?: true }

export function subirComprobanteDePago(datos: unknown): RespuestaDeSubida {
  const { sesion } = datos as { sesion: string }
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) {
    return { subido: false, sesionVencida: true, mensaje: MENSAJE_SESION_VENCIDA }
  }
  return { subido: false, mensaje: '' }
}
