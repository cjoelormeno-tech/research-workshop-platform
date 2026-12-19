// H8: el egresado con la documentación lista pide su recibo y queda preinscrito.
import { revisarComprobante } from '../preinscripcion/comprobante.ts'
import type { Comprobante, SolicitudDeComprobante } from '../preinscripcion/comprobante.ts'
import { avisoAPagos } from '../preinscripcion/aviso-a-pagos.ts'
import { correoDeConfirmacion } from '../preinscripcion/correo-de-confirmacion.ts'
import { estaPreinscrito, filaDeLaPreinscripcion } from '../preinscripcion/preinscripciones.ts'
import { archivoVigente } from '../subir-documentos/documentos-subidos.ts'
import type { CualDocumento } from '../subir-documentos/revisar-archivo.ts'
import { leerFechasDeLaConvocatoriaVigente } from './calendario.ts'
import {
  abrirPestana,
  egresadoAlDia,
  ESPERA_MAXIMA_POR_EL_CANDADO_MS,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
  propiedadObligatoria,
} from './compartido.ts'
import { enviarCorreo } from './correo.ts'
import { PESTANA_DOCUMENTOS_SUBIDOS, SUBIDAS_MAXIMAS_EN_24_HORAS } from './paso-subir-documentos.ts'
import { guardarElPdfUnico } from './pdf-unico.ts'
import {
  DECLARACION_ACEPTADA,
  documentoDeLaSesion,
  MENSAJE_SESION_VENCIDA,
  PREFIJO_DE_DECLARACION,
} from './sesion.ts'

const PESTANA_PREINSCRIPCIONES = 'Preinscripciones'
// El correo de Pagos va en las propiedades del script, no en el repositorio.
const PROPIEDAD_CORREO_PAGOS = 'CORREO_PAGOS'
const MENSAJE_DECLARACION_SIN_ACEPTAR = 'Primero acepta la declaración jurada para pedir tu recibo.'
// Joel (19/12, P5): Pagos emite el recibo en un plazo máximo de 1 día hábil.
const MENSAJE_PREINSCRIPCION_CONFIRMADA =
  'Confirmamos tu preinscripción. En un plazo máximo de 1 día hábil te enviaremos a tu correo tu recibo de pago.'
// Joel (19/12, P42): entre convocatorias, la atención es por WhatsApp.
const MENSAJE_INSCRIPCION_CERRADA =
  'Las inscripciones están cerradas por ahora. Escríbenos por WhatsApp para conocer la próxima convocatoria.'
// Sin el PDF único guardado, la USMP no tendría la DJ firmada: no se confirma.
const MENSAJE_LIMITE_DE_ARCHIVOS =
  'Hoy ya no podemos registrar tu preinscripción: llegaste al límite de ' +
  `${SUBIDAS_MAXIMAS_EN_24_HORAS} archivos en 24 horas. Vuelve a intentarlo mañana o escríbenos por WhatsApp.`
const NOMBRES_DE_LOS_ARCHIVOS: Readonly<Record<CualDocumento, string>> = {
  documentoDeIdentidad: 'tu documento de identidad',
  firma: 'tu firma',
}

type RespuestaDePreinscripcion =
  | { readonly confirmado: true; readonly mensaje: string }
  | { readonly confirmado: false; readonly mensaje: string; readonly sesionVencida?: true }

// Es asíncrona porque arma el PDF único con pdf-lib (H7b), como descargarDeclaracion.
export async function confirmarPreinscripcion(datos: unknown): Promise<RespuestaDePreinscripcion> {
  const { sesion, ...solicitudDeComprobante } = datos as SolicitudDeComprobante & {
    sesion: string
  }
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) {
    return { confirmado: false, sesionVencida: true, mensaje: MENSAJE_SESION_VENCIDA }
  }
  // Si la caché perdió la marca, en la página la DJ ya no se ve: se vuelve al ingreso.
  if (CacheService.getScriptCache().get(PREFIJO_DE_DECLARACION + sesion) !== DECLARACION_ACEPTADA) {
    return { confirmado: false, sesionVencida: true, mensaje: MENSAJE_DECLARACION_SIN_ACEPTAR }
  }
  const propiedades = PropertiesService.getScriptProperties()
  const preinscripciones = abrirPestana(
    propiedades,
    PROPIEDAD_ID_BD_INSCRIPCIONES,
    PESTANA_PREINSCRIPCIONES,
  )
  // Un segundo clic, o el botón pulsado de nuevo tras recargar: ya está preinscrito.
  if (estaPreinscrito(preinscripciones, documento)) {
    return { confirmado: true, mensaje: MENSAJE_PREINSCRIPCION_CONFIRMADA }
  }
  const documentosSubidos = abrirPestana(
    propiedades,
    PROPIEDAD_ID_BD_INSCRIPCIONES,
    PESTANA_DOCUMENTOS_SUBIDOS,
  )
  const idDelDocumentoDeIdentidad = archivoVigente(documentosSubidos, documento, 'documentoDeIdentidad')
  const idDeLaFirma = archivoVigente(documentosSubidos, documento, 'firma')
  if (idDelDocumentoDeIdentidad === undefined || idDeLaFirma === undefined) {
    const faltan = [
      ...(idDelDocumentoDeIdentidad === undefined ? [NOMBRES_DE_LOS_ARCHIVOS.documentoDeIdentidad] : []),
      ...(idDeLaFirma === undefined ? [NOMBRES_DE_LOS_ARCHIVOS.firma] : []),
    ]
    return { confirmado: false, mensaje: `Antes de pedir tu recibo, sube ${faltan.join(' y ')}.` }
  }
  const revision = revisarComprobante(solicitudDeComprobante)
  if (!revision.valido) return { confirmado: false, mensaje: revision.mensaje }
  const fechas = leerFechasDeLaConvocatoriaVigente()
  if (!fechas) return { confirmado: false, mensaje: MENSAJE_INSCRIPCION_CERRADA }
  const correoDePagos = propiedadObligatoria(propiedades, PROPIEDAD_CORREO_PAGOS)
  const egresado = egresadoAlDia(propiedades, documento)
  // Joel (14/12): al confirmar, la carpeta privada guarda la DJ firmada con el documento,
  // aunque el egresado no la haya descargado.
  if ((await guardarElPdfUnico(egresado, { idDeLaFirma, idDelDocumentoDeIdentidad })) === null) {
    return { confirmado: false, mensaje: MENSAJE_LIMITE_DE_ARCHIVOS }
  }
  if (anotarSiEsNueva(preinscripciones, documento, revision.comprobante)) {
    // Fuera del candado: enviar correos tarda, y los demás egresados esperarían.
    enviarCorreo(correoDeConfirmacion(egresado, fechas.cierreDeInscripciones))
    enviarCorreo(avisoAPagos(egresado, revision.comprobante, correoDePagos))
  }
  return { confirmado: true, mensaje: MENSAJE_PREINSCRIPCION_CONFIRMADA }
}

// Dos clics a la vez verían los dos que aún no hay fila: de la revisión a la fila nueva,
// de a uno. false si otro clic ya la había anotado.
function anotarSiEsNueva(
  preinscripciones: GoogleAppsScript.Spreadsheet.Sheet,
  documento: string,
  comprobante: Comprobante,
): boolean {
  const candado = LockService.getScriptLock()
  candado.waitLock(ESPERA_MAXIMA_POR_EL_CANDADO_MS)
  try {
    if (estaPreinscrito(preinscripciones, documento)) return false
    const [titulos = []] = preinscripciones.getDataRange().getValues()
    preinscripciones.appendRow(filaDeLaPreinscripcion(titulos, documento, new Date(), comprobante))
    return true
  } finally {
    candado.releaseLock()
  }
}
