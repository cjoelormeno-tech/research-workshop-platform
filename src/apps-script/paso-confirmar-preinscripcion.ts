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
  abrirPreinscripciones,
  agregarFilaComoTexto,
  egresadoAlDia,
  conElCandado,
  esTextoCorto,
  PROPIEDAD_CORREO_PAGOS,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
  PROPIEDAD_URL_DEL_PANEL_DE_PAGOS,
  propiedadObligatoria,
} from './compartido.ts'
import type { Propiedades } from './compartido.ts'
import { enviarSinDetenerse } from './correo.ts'
import { PESTANA_DOCUMENTOS_SUBIDOS, SUBIDAS_MAXIMAS_EN_24_HORAS } from './paso-subir-documentos.ts'
import { guardarElPdfUnico } from './pdf-unico.ts'
import type { ArchivosVigentes } from './pdf-unico.ts'
import {
  DECLARACION_ACEPTADA,
  documentoDeLaSesion,
  esCodigoDeSesion,
  MENSAJE_SESION_VENCIDA,
  PREFIJO_DE_DECLARACION,
  PREFIJO_DE_FIRMA,
} from './sesion.ts'

const MENSAJE_DECLARACION_SIN_ACEPTAR = 'Primero acepta la declaración jurada para pedir tu recibo.'
// El mismo nombre con que la descarga la página (H7).
const NOMBRE_DE_LA_DECLARACION_ADJUNTA = 'declaracion-jurada.pdf'
const TIPO_PDF = 'application/pdf'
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
// Decisión técnica (19/12): la razón social y la dirección fiscal, hasta 150 caracteres.
const LONGITUD_MAXIMA_DE_UN_DATO_DE_LA_FACTURA = 150
const MENSAJE_COMPROBANTE_ILEGIBLE =
  'Revisa tu comprobante: elige boleta o factura y, con factura, escribe el RUC, la razón ' +
  `social y la dirección fiscal (hasta ${LONGITUD_MAXIMA_DE_UN_DATO_DE_LA_FACTURA} caracteres cada uno).`
// El PDF único quedó con un archivo que ya no vale: al volver a pulsar se arma de nuevo.
const MENSAJE_ARCHIVOS_CAMBIARON =
  'Tu documento de identidad o tu firma cambiaron mientras confirmábamos. Vuelve a pulsar ' +
  '"Documentación lista, emitir recibo".'
const MENSAJE_ERROR_AL_CONFIRMAR =
  'Tuvimos un problema al confirmar tu preinscripción. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'
const NOMBRES_DE_LOS_ARCHIVOS: Readonly<Record<CualDocumento, string>> = {
  documentoDeIdentidad: 'tu documento de identidad',
  firma: 'tu firma',
}

type RespuestaDePreinscripcion =
  | { readonly confirmado: true; readonly mensaje: string }
  | { readonly confirmado: false; readonly mensaje: string; readonly sesionVencida?: true }

// Un código vencido (la caché lo borra a la hora, o antes) y uno inventado se tratan igual.
const SESION_VENCIDA = {
  confirmado: false,
  sesionVencida: true,
  mensaje: MENSAJE_SESION_VENCIDA,
} as const

// Es asíncrona porque arma el PDF único con pdf-lib (H7b), como descargarDeclaracion.
export async function confirmarPreinscripcion(datos: unknown): Promise<RespuestaDePreinscripcion> {
  const sesion = leerSesion(datos)
  if (sesion === null) return SESION_VENCIDA
  const solicitudDeComprobante = leerComprobante(datos)
  if (solicitudDeComprobante === null) {
    return { confirmado: false, mensaje: MENSAJE_COMPROBANTE_ILEGIBLE }
  }
  try {
    return await confirmarConLaSesion(sesion, solicitudDeComprobante)
  } catch (error) {
    // Al registro va solo el error técnico, nunca el documento ni los datos del comprobante.
    console.error('No se pudo confirmar una preinscripción.', String(error))
    return { confirmado: false, mensaje: MENSAJE_ERROR_AL_CONFIRMAR }
  }
}

async function confirmarConLaSesion(
  sesion: string,
  solicitudDeComprobante: SolicitudDeComprobante,
): Promise<RespuestaDePreinscripcion> {
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) return SESION_VENCIDA
  // Si la caché perdió la marca, en la página la DJ ya no se ve: se vuelve al ingreso.
  if (CacheService.getScriptCache().get(PREFIJO_DE_DECLARACION + sesion) !== DECLARACION_ACEPTADA) {
    return { confirmado: false, sesionVencida: true, mensaje: MENSAJE_DECLARACION_SIN_ACEPTAR }
  }
  const propiedades = PropertiesService.getScriptProperties()
  const preinscripciones = abrirPreinscripciones(propiedades)
  // Un segundo clic, o el botón pulsado de nuevo tras recargar: ya está preinscrito.
  if (estaPreinscrito(preinscripciones, documento)) {
    return { confirmado: true, mensaje: MENSAJE_PREINSCRIPCION_CONFIRMADA }
  }
  const archivos = leerArchivosVigentes(propiedades, documento)
  if (typeof archivos === 'string') return { confirmado: false, mensaje: archivos }
  const revision = revisarComprobante(solicitudDeComprobante)
  if (!revision.valido) return { confirmado: false, mensaje: revision.mensaje }
  const fechas = leerFechasDeLaConvocatoriaVigente()
  if (!fechas) return { confirmado: false, mensaje: MENSAJE_INSCRIPCION_CERRADA }
  const correoDePagos = propiedadObligatoria(propiedades, PROPIEDAD_CORREO_PAGOS)
  const urlDelPanel = propiedadObligatoria(propiedades, PROPIEDAD_URL_DEL_PANEL_DE_PAGOS)
  const egresado = egresadoAlDia(propiedades, documento)
  // Joel (14/12): al confirmar, la carpeta privada guarda la DJ firmada con el documento,
  // aunque el egresado no la haya descargado.
  const declaracion = await guardarElPdfUnico(egresado, archivos)
  if (declaracion === null) {
    return { confirmado: false, mensaje: MENSAJE_LIMITE_DE_ARCHIVOS }
  }
  const adjuntosDeT1 = declaracionParaT1(sesion, archivos, declaracion)
  const anotacion = anotarSiEsNueva(
    preinscripciones,
    propiedades,
    documento,
    archivos,
    revision.comprobante,
  )
  if (anotacion === 'archivosCambiaron') {
    return { confirmado: false, mensaje: MENSAJE_ARCHIVOS_CAMBIARON }
  }
  if (anotacion === 'anotada') {
    // Fuera del candado: enviar correos tarda, y los demás egresados esperarían.
    const conLaDeclaracionAdjunta = adjuntosDeT1.length > 0
    enviarSinDetenerse(
      correoDeConfirmacion(egresado, fechas.cierreDeInscripciones, { conLaDeclaracionAdjunta }),
      'el correo de confirmación al egresado',
      adjuntosDeT1,
    )
    enviarSinDetenerse(
      avisoAPagos(egresado, revision.comprobante, correoDePagos, urlDelPanel),
      'el aviso a Pagos',
    )
  }
  return { confirmado: true, mensaje: MENSAJE_PREINSCRIPCION_CONFIRMADA }
}

// H22 (Joel, 31/12): T1 lleva la DJ, por si olvidó descargarla. Solo la DJ, sin el documento
// de identidad: un correo está menos protegido que la carpeta privada. Y, como la descarga
// (pregunta 34), solo si la firma vigente es la que subió en esta sesión: quien entra con el
// documento y la fecha de otro, y cambia el correo, no recibe la firma de esa persona.
// Si algo falla al prepararla, T1 sale sin ella, como cualquier correo que falla: no detiene
// la preinscripción ni el aviso a Pagos.
function declaracionParaT1(
  sesion: string,
  archivos: ArchivosVigentes,
  declaracion: GoogleAppsScript.Byte[],
): GoogleAppsScript.Base.Blob[] {
  try {
    const firmaDeEstaSesion = CacheService.getScriptCache().get(PREFIJO_DE_FIRMA + sesion)
    if (firmaDeEstaSesion !== archivos.idDeLaFirma) return []
    return [Utilities.newBlob(declaracion, TIPO_PDF, NOMBRE_DE_LA_DECLARACION_ADJUNTA)]
  } catch (error) {
    // Solo el error técnico: nunca el documento ni la DJ.
    console.error('No se pudo preparar la DJ para el correo T1; sale sin ella.', String(error))
    return []
  }
}

// Lo que llega del navegador puede venir manipulado: un código de sesión de largo
// razonable. Lo demás se trata como un código inventado.
function leerSesion(datos: unknown): string | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { sesion } = datos as Record<string, unknown>
  return esCodigoDeSesion(sesion) ? sesion : null
}

// Boleta o factura, y los datos de la factura como textos de largo razonable (o ausentes).
function leerComprobante(datos: unknown): SolicitudDeComprobante | null {
  const { comprobante, ruc, razonSocial, direccionFiscal } = datos as Record<string, unknown>
  if (comprobante !== 'boleta' && comprobante !== 'factura') return null
  const datosDeLaFactura = { ruc, razonSocial, direccionFiscal }
  const sonTextos = Object.values(datosDeLaFactura).every(
    (valor) => valor === undefined || esTextoCorto(valor, LONGITUD_MAXIMA_DE_UN_DATO_DE_LA_FACTURA),
  )
  if (!sonTextos) return null
  return { comprobante, ...datosDeLaFactura } as SolicitudDeComprobante
}

// El documento de identidad y la firma vigentes, o el mensaje que dice cuáles faltan.
function leerArchivosVigentes(
  propiedades: Propiedades,
  documento: string,
): ArchivosVigentes | string {
  const documentosSubidos = abrirPestana(
    propiedades,
    PROPIEDAD_ID_BD_INSCRIPCIONES,
    PESTANA_DOCUMENTOS_SUBIDOS,
  )
  const idDelDocumentoDeIdentidad = archivoVigente(documentosSubidos, documento, 'documentoDeIdentidad')
  const idDeLaFirma = archivoVigente(documentosSubidos, documento, 'firma')
  if (idDelDocumentoDeIdentidad !== undefined && idDeLaFirma !== undefined) {
    return { idDelDocumentoDeIdentidad, idDeLaFirma }
  }
  const faltan = [
    ...(idDelDocumentoDeIdentidad === undefined ? [NOMBRES_DE_LOS_ARCHIVOS.documentoDeIdentidad] : []),
    ...(idDeLaFirma === undefined ? [NOMBRES_DE_LOS_ARCHIVOS.firma] : []),
  ]
  return `Antes de pedir tu recibo, sube ${faltan.join(' y ')}.`
}

// Dos clics a la vez verían los dos que aún no hay fila: de la revisión a la fila nueva,
// de a uno. Con el mismo candado, otra pestaña no puede cambiar el documento ni la firma
// entre la revisión y la fila: si cambiaron mientras se armaba el PDF único, no se anota.
function anotarSiEsNueva(
  preinscripciones: GoogleAppsScript.Spreadsheet.Sheet,
  propiedades: Propiedades,
  documento: string,
  archivosDelPdf: ArchivosVigentes,
  comprobante: Comprobante,
): 'anotada' | 'yaEstaba' | 'archivosCambiaron' {
  return conElCandado(() => {
    if (estaPreinscrito(preinscripciones, documento)) return 'yaEstaba'
    const vigentes = leerArchivosVigentes(propiedades, documento)
    const sonLosDelPdf =
      typeof vigentes !== 'string' &&
      vigentes.idDelDocumentoDeIdentidad === archivosDelPdf.idDelDocumentoDeIdentidad &&
      vigentes.idDeLaFirma === archivosDelPdf.idDeLaFirma
    if (!sonLosDelPdf) return 'archivosCambiaron'
    const [titulos = []] = preinscripciones.getDataRange().getValues()
    agregarFilaComoTexto(
      preinscripciones,
      filaDeLaPreinscripcion(titulos, documento, new Date(), comprobante),
    )
    return 'anotada'
  })
}
