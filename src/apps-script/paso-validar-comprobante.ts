// H11: desde el panel de pagos, el asistente revisa la captura del pago que subió el
// egresado y la marca válida o no válida. Solo las cuentas de Pagos.
import { comprobantesEnRevision } from '../pagos/comprobantes-de-pago.ts'
import { correoDeLaInscripcion } from '../pagos/correo-de-la-inscripcion.ts'
import { filaDeLaValidacion } from '../pagos/validaciones-de-pago.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import { leerFechasDeLaConvocatoriaVigente } from './calendario.ts'
import {
  abrirComprobantesDePago,
  abrirValidacionesDePago,
  egresadoAlDia,
  esTextoCorto,
} from './compartido.ts'
import { enviarCorreo, sinDirecciones } from './correo.ts'
import {
  cuentaDePagos,
  leerDocumentoDeLaSolicitud,
  MENSAJE_SOLICITUD_ILEGIBLE,
  SIN_ACCESO,
} from './paso-panel-de-pagos.ts'
import { TIPOS_MIME } from './paso-subir-documentos.ts'

// Los ID de Drive miden hoy entre 33 y 44 caracteres: con margen.
const LONGITUD_MAXIMA_DEL_ID_DE_DRIVE = 100
const MENSAJE_SIN_CAPTURA_EN_REVISION =
  'Ese egresado ya no tiene una captura en revisión. Vuelve a cargar la página.'
const MENSAJE_CORREO_SIN_ENVIAR =
  'No pudimos enviar el correo al egresado. Inténtalo de nuevo en unos minutos.'
const MENSAJE_NO_ES_UNA_IMAGEN =
  'Ese archivo no es una imagen PNG o JPG y no se puede mostrar. Avisa al equipo técnico.'

type VistaDelComprobante =
  | { readonly visto: false; readonly mensaje: string }
  // La captura en base64, con su tipo: la página la muestra como imagen.
  | { readonly visto: true; readonly tipo: string; readonly contenido: string }

type RespuestaDeLaMarca = { readonly marcado: boolean; readonly mensaje: string }

// Válido: el egresado queda inscrito.
export function marcarComprobanteValido(datos: unknown): RespuestaDeLaMarca {
  const propiedades = PropertiesService.getScriptProperties()
  const cuenta = cuentaDePagos(propiedades)
  if (cuenta === null) return { marcado: false, mensaje: SIN_ACCESO.mensaje }
  const solicitud = leerSolicitudDeRevision(datos)
  if (solicitud === null) return { marcado: false, mensaje: MENSAJE_SOLICITUD_ILEGIBLE }
  const { documento, idDelArchivo } = solicitud
  const egresado = egresadoAlDia(propiedades, documento)
  const fechas = leerFechasDeLaConvocatoriaVigente()
  if (!fechas) throw new Error('No hay una convocatoria vigente en BD_Calendario.')
  // "Inscrito" quiere decir que el egresado recibió el T3: el correo sale antes de anotarlo.
  try {
    enviarCorreo(correoDeLaInscripcion(egresado, fechas))
  } catch (error) {
    console.error('No se pudo enviar el correo de la inscripción.', sinDirecciones(String(error)))
    return { marcado: false, mensaje: MENSAJE_CORREO_SIN_ENVIAR }
  }
  const validaciones = abrirValidacionesDePago(propiedades)
  const [titulos = []] = validaciones.getDataRange().getValues()
  validaciones.appendRow(
    filaDeLaValidacion(titulos, { documento, idDelArchivo, fecha: new Date(), cuenta }),
  )
  return { marcado: true, mensaje: 'El pago quedó validado: el egresado ya está inscrito.' }
}

// La página envía el documento y el ID de la captura que vio el asistente. Lo que llega del
// navegador puede venir manipulado, aun desde una cuenta autorizada.
function leerSolicitudDeRevision(datos: unknown): { documento: string; idDelArchivo: string } | null {
  const documento = leerDocumentoDeLaSolicitud(datos)
  if (documento === null) return null
  const { idDelArchivo } = datos as Record<string, unknown>
  if (!esTextoCorto(idDelArchivo, LONGITUD_MAXIMA_DEL_ID_DE_DRIVE)) return null
  return { documento, idDelArchivo }
}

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
  const bytes = DriveApp.getFileById(comprobante.idDelArchivo).getBlob().getBytes()
  // El ID sale de la hoja: si alguien lo cambiara por el de otro archivo de la cuenta dueña,
  // el panel no debe entregarlo. Solo imágenes, como las que acepta la subida.
  const revision = revisarArchivo('comprobanteDePago', bytes)
  if (!revision.valido) {
    console.error(
      'La fila de "Comprobantes de pago" apunta a un archivo que no es una imagen PNG o JPG.',
    )
    return { visto: false, mensaje: MENSAJE_NO_ES_UNA_IMAGEN }
  }
  return {
    visto: true,
    tipo: TIPOS_MIME[revision.formato],
    contenido: Utilities.base64Encode(bytes),
  }
}
