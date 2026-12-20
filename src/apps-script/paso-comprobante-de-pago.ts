// H10: el egresado con recibo sube la captura de su pago (el "comprobante de pago"), para
// que Pagos la valide (H11).
import { recibosVigentes } from '../pagos/recibos.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import { abrirRecibos, esTextoCorto } from './compartido.ts'
import { esArchivoEnBase64 } from './paso-subir-documentos.ts'
import { documentoDeLaSesion, MENSAJE_SESION_VENCIDA } from './sesion.ts'

const MENSAJE_ARCHIVO_ILEGIBLE =
  'No pudimos leer el archivo. Elige otro archivo e inténtalo de nuevo.'
const MENSAJE_SIN_RECIBO =
  'Todavía no tienes tu recibo de pago: cuando te llegue, paga y sube aquí la captura.'

type RespuestaDeSubida =
  | { readonly subido: true; readonly mensaje: string }
  | { readonly subido: false; readonly mensaje: string; readonly sesionVencida?: true }

export function subirComprobanteDePago(datos: unknown): RespuestaDeSubida {
  const solicitud = leerSolicitud(datos)
  if (!solicitud) return { subido: false, mensaje: MENSAJE_ARCHIVO_ILEGIBLE }
  const documento = documentoDeLaSesion(solicitud.sesion)
  if (documento === null) {
    return { subido: false, sesionVencida: true, mensaje: MENSAJE_SESION_VENCIDA }
  }
  const propiedades = PropertiesService.getScriptProperties()
  if (!recibosVigentes(abrirRecibos(propiedades)).has(documento)) {
    return { subido: false, mensaje: MENSAJE_SIN_RECIBO }
  }
  const revision = revisarArchivo('comprobanteDePago', Utilities.base64Decode(solicitud.contenido))
  if (!revision.valido) return { subido: false, mensaje: revision.mensaje }
  return { subido: false, mensaje: '' }
}

// Lo que llega del navegador puede venir manipulado: el código de sesión y el archivo en
// base64, nada más.
function leerSolicitud(datos: unknown): { sesion: string; contenido: string } | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { sesion, contenido } = datos as Record<string, unknown>
  if (!esTextoCorto(sesion) || !esArchivoEnBase64(contenido)) return null
  return { sesion, contenido }
}
