// H11: desde el panel de pagos, el asistente revisa la captura del pago que subió el
// egresado y la marca válida o no válida. Solo las cuentas de Pagos.
import { comprobantesEnRevision } from '../pagos/comprobantes-de-pago.ts'
import { abrirComprobantesDePago } from './compartido.ts'
import {
  cuentaDePagos,
  leerDocumentoDeLaSolicitud,
  MENSAJE_SOLICITUD_ILEGIBLE,
  SIN_ACCESO,
} from './paso-panel-de-pagos.ts'

const MENSAJE_SIN_CAPTURA_EN_REVISION =
  'Ese egresado ya no tiene una captura en revisión. Vuelve a cargar la página.'

type VistaDelComprobante =
  | { readonly visto: false; readonly mensaje: string }
  // La captura en base64, con su tipo: la página la muestra como imagen.
  | { readonly visto: true; readonly tipo: string; readonly contenido: string }

// La captura la lee el servidor, con la cuenta dueña: así Pagos no necesita acceso a la
// carpeta privada, que también guarda los DNI y las firmas.
export function verComprobanteDePago(datos: unknown): VistaDelComprobante {
  const propiedades = PropertiesService.getScriptProperties()
  if (cuentaDePagos(propiedades) === null) return { visto: false, mensaje: SIN_ACCESO.mensaje }
  const documento = leerDocumentoDeLaSolicitud(datos)
  if (documento === null) return { visto: false, mensaje: MENSAJE_SOLICITUD_ILEGIBLE }
  const comprobante = comprobantesEnRevision(abrirComprobantesDePago(propiedades)).get(documento)
  // Otro asistente pudo revisarla mientras tanto.
  if (comprobante === undefined) return { visto: false, mensaje: MENSAJE_SIN_CAPTURA_EN_REVISION }
  const captura = DriveApp.getFileById(comprobante.idDelArchivo).getBlob()
  return {
    visto: true,
    tipo: captura.getContentType() ?? '',
    contenido: Utilities.base64Encode(captura.getBytes()),
  }
}
