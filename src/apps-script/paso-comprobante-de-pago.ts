// H10: el egresado con recibo sube la captura de su pago (el "comprobante de pago"), para
// que Pagos la valide (H11).
import { avisoDelComprobanteDePago } from '../pagos/aviso-del-comprobante.ts'
import { comprobantesEnRevision, filaDelComprobanteDePago } from '../pagos/comprobantes-de-pago.ts'
import { recibosVigentes } from '../pagos/recibos.ts'
import { leerValidaciones } from '../pagos/validaciones-de-pago.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import {
  abrirComprobantesDePago,
  abrirRecibos,
  abrirValidacionesDePago,
  agregarFilaComoTexto,
  egresadoAlDia,
  conElCandado,
  PROPIEDAD_CORREO_PAGOS,
  propiedadObligatoria,
} from './compartido.ts'
import { enviarSinDetenerse } from './correo.ts'
import {
  abrirCarpetaPrivada,
  esArchivoEnBase64,
  MENSAJE_ARCHIVO_ILEGIBLE,
  MENSAJE_ERROR_AL_SUBIR,
  TIPOS_MIME,
} from './paso-subir-documentos.ts'
import type { RespuestaDeSubida } from './paso-subir-documentos.ts'
import { documentoDeLaSesion, esCodigoDeSesion, MENSAJE_SESION_VENCIDA } from './sesion.ts'

// La dirección del panel de pagos (la de la app con ?vista=pagos, o la de su implementación
// solo para el dominio, si hace falta el plan B de H9).
export const PROPIEDAD_URL_DEL_PANEL_DE_PAGOS = 'URL_DEL_PANEL_DE_PAGOS'
// Así empieza el nombre de cada captura de pago en la carpeta privada.
export const PREFIJO_DE_LA_CAPTURA = 'comprobante-'
const MENSAJE_SIN_RECIBO =
  'Todavía no tienes tu recibo de pago: cuando te llegue, paga y sube aquí la captura.'
// Joel (19/12, P20).
const MENSAJE_COMPROBANTE_SUBIDO =
  'Recibimos la captura de tu pago. Pagos la valida en un plazo máximo de 1 día hábil y te ' +
  'avisamos por correo.'
// Mientras está en revisión no se sube otro (pregunta 44).
const MENSAJE_YA_EN_REVISION =
  'Ya recibimos la captura de tu pago y está en revisión. Si te equivocaste de captura, ' +
  'escríbenos por WhatsApp.'
const MENSAJE_YA_INSCRITO = 'Tu inscripción ya está completa: no hace falta subir otra captura.'

export function subirComprobanteDePago(datos: unknown): RespuestaDeSubida {
  const solicitud = leerSolicitud(datos)
  if (!solicitud) return { subido: false, mensaje: MENSAJE_ARCHIVO_ILEGIBLE }
  try {
    return subirConLaSesion(solicitud)
  } catch (error) {
    // Al registro va solo el error técnico, nunca el documento ni el archivo.
    console.error('No se pudo guardar un comprobante de pago.', String(error))
    return { subido: false, mensaje: MENSAJE_ERROR_AL_SUBIR }
  }
}

function subirConLaSesion(solicitud: SolicitudDeSubida): RespuestaDeSubida {
  const documento = documentoDeLaSesion(solicitud.sesion)
  if (documento === null) {
    return { subido: false, sesionVencida: true, mensaje: MENSAJE_SESION_VENCIDA }
  }
  const propiedades = PropertiesService.getScriptProperties()
  const recibos = abrirRecibos(propiedades)
  if (!recibosVigentes(recibos).has(documento)) return { subido: false, mensaje: MENSAJE_SIN_RECIBO }
  // Antes de leer el archivo y de tomar el candado, que comparte toda la app. Con el candado
  // se vuelve a revisar, por si llegan dos a la vez.
  const comprobantes = abrirComprobantesDePago(propiedades)
  const validaciones = abrirValidacionesDePago(propiedades)
  // H11: con el pago validado, no hace falta otra. Con el candado se vuelve a revisar.
  if (leerValidaciones(validaciones).inscritos.has(documento)) {
    return { subido: false, mensaje: MENSAJE_YA_INSCRITO }
  }
  if (tieneUnaCapturaEnRevision(comprobantes, validaciones, documento)) {
    return { subido: false, mensaje: MENSAJE_YA_EN_REVISION }
  }
  const bytes = Utilities.base64Decode(solicitud.contenido)
  const revision = revisarArchivo('comprobanteDePago', bytes)
  if (!revision.valido) return { subido: false, mensaje: revision.mensaje }
  const { formato } = revision
  // Lo que necesita el aviso a Pagos se lee antes de guardar: si falta algo, no queda un
  // comprobante subido del que Pagos no se entera.
  const egresado = egresadoAlDia(propiedades, documento)
  const correoDePagos = propiedadObligatoria(propiedades, PROPIEDAD_CORREO_PAGOS)
  const urlDelPanel = propiedadObligatoria(propiedades, PROPIEDAD_URL_DEL_PANEL_DE_PAGOS)
  // Un nombre sin el documento ni el nombre del egresado, como el recibo.
  const nombre = `${PREFIJO_DE_LA_CAPTURA}${Utilities.getUuid()}.${formato}`
  const captura = Utilities.newBlob(bytes, TIPOS_MIME[formato], nombre)
  const carpeta = abrirCarpetaPrivada(propiedades)
  // Dos pestañas a la vez leerían las dos "sin comprobante", y un recibo nuevo de Pagos
  // podría cruzarse con la captura: de la lectura a la fila, de a una acción.
  const guardado = conElCandado(() =>
    guardarSiNoHayOtro(recibos, comprobantes, validaciones, carpeta, { documento, captura }),
  )
  if ('rechazo' in guardado) return { subido: false, mensaje: guardado.rechazo }
  const { numeroDeRecibo } = guardado
  // Fuera del candado: enviar correos tarda. Si el aviso no sale, el comprobante igual
  // queda: Pagos lo ve en el panel.
  enviarSinDetenerse(
    avisoDelComprobanteDePago(egresado, numeroDeRecibo, correoDePagos, urlDelPanel),
    'el aviso a Pagos del comprobante',
  )
  return { subido: true, mensaje: MENSAJE_COMPROBANTE_SUBIDO }
}

// H11: una captura que Pagos ya revisó (por ejemplo, "no válida") no impide subir otra.
function tieneUnaCapturaEnRevision(
  comprobantes: GoogleAppsScript.Spreadsheet.Sheet,
  validaciones: GoogleAppsScript.Spreadsheet.Sheet,
  documento: string,
): boolean {
  const { revisadas } = leerValidaciones(validaciones)
  return comprobantesEnRevision(comprobantes, revisadas).has(documento)
}

type ComprobantePorGuardar = {
  readonly documento: string
  readonly captura: GoogleAppsScript.Base.Blob
}

type Guardado = { readonly numeroDeRecibo: string } | { readonly rechazo: string }

// Con el candado puesto: guarda la captura y la anota con el número del recibo vigente, que
// devuelve. Si ya hay una en revisión, no guarda nada y devuelve el motivo para el egresado.
function guardarSiNoHayOtro(
  recibos: GoogleAppsScript.Spreadsheet.Sheet,
  comprobantes: GoogleAppsScript.Spreadsheet.Sheet,
  validaciones: GoogleAppsScript.Spreadsheet.Sheet,
  carpeta: GoogleAppsScript.Drive.Folder,
  comprobante: ComprobantePorGuardar,
): Guardado {
  // Otra pestaña pudo subir una captura que Pagos validó mientras esta esperaba el candado.
  if (leerValidaciones(validaciones).inscritos.has(comprobante.documento)) {
    return { rechazo: MENSAJE_YA_INSCRITO }
  }
  if (tieneUnaCapturaEnRevision(comprobantes, validaciones, comprobante.documento)) {
    return { rechazo: MENSAJE_YA_EN_REVISION }
  }
  const numeroDeRecibo = recibosVigentes(recibos).get(comprobante.documento)
  // Las filas de Recibos solo se agregan: quien tenía recibo al llegar lo sigue teniendo.
  if (numeroDeRecibo === undefined) throw new Error('El egresado de la sesión perdió su recibo.')
  const archivo = carpeta.createFile(comprobante.captura)
  const [titulos = []] = comprobantes.getDataRange().getValues()
  try {
    agregarFilaComoTexto(
      comprobantes,
      filaDelComprobanteDePago(titulos, {
        documento: comprobante.documento,
        numeroDeRecibo,
        idDelArchivo: archivo.getId(),
        fecha: new Date(),
      }),
    )
  } catch (error) {
    // Sin su fila, nadie sabría de quién es la captura: no se deja en la carpeta.
    archivo.setTrashed(true)
    throw error
  }
  return { numeroDeRecibo }
}

// Lo que llega del navegador puede venir manipulado: el código de sesión y el archivo en
// base64, nada más.
type SolicitudDeSubida = { readonly sesion: string; readonly contenido: string }

function leerSolicitud(datos: unknown): SolicitudDeSubida | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { sesion, contenido } = datos as Record<string, unknown>
  if (!esCodigoDeSesion(sesion) || !esArchivoEnBase64(contenido)) return null
  return { sesion, contenido }
}
