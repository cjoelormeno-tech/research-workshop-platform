// H7: el egresado descarga su declaración jurada en PDF, con sus datos y su firma.
import {
  DocumentoIlegible,
  unirDeclaracionYDocumento,
} from '../declaracion-jurada/declaracion-con-documento.ts'
import type { DocumentoDeIdentidad } from '../declaracion-jurada/declaracion-con-documento.ts'
import { declaracionParaImprimir } from '../declaracion-jurada/declaracion-para-imprimir.ts'
import { archivoVigente } from '../subir-documentos/documentos-subidos.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import {
  abrirDatosActualizados,
  abrirPestana,
  esTextoCorto,
  leerEgresadosAlDia,
  LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
} from './compartido.ts'
import {
  guardarEnLugarDelAnterior,
  llegoAlTopeDeSubidas,
  PESTANA_DOCUMENTOS_SUBIDOS,
  SUBIDAS_MAXIMAS_EN_24_HORAS,
} from './paso-subir-documentos.ts'
import {
  DECLARACION_ACEPTADA,
  documentoDeLaSesion,
  FIRMA_SUBIDA,
  MENSAJE_SESION_VENCIDA,
  PREFIJO_DE_DECLARACION,
  PREFIJO_DE_FIRMA,
} from './sesion.ts'

const TIPO_PDF = 'application/pdf'
const MENSAJE_DECLARACION_LISTA = 'Tu declaración jurada está lista.'
const MENSAJE_DECLARACION_SIN_ACEPTAR = 'Primero acepta la declaración jurada para descargarla.'
const MENSAJE_FALTAN_DOCUMENTOS =
  'Primero sube tu documento de identidad y tu firma para armar tu declaración jurada.'
const MENSAJE_FIRMA_DE_OTRA_SESION =
  'Para proteger tu firma, súbela otra vez y luego descarga tu declaración jurada.'
// Quien descargó varias veces no subió "archivos": se le dice qué cuenta para el límite.
const MENSAJE_LIMITE_DE_DESCARGAS =
  'Hoy ya no podemos armar otra declaración jurada: cada descarga cuenta para el límite de ' +
  `${SUBIDAS_MAXIMAS_EN_24_HORAS} archivos en 24 horas. Vuelve a intentarlo mañana o escríbenos por WhatsApp.`
const MENSAJE_ERROR_AL_DESCARGAR =
  'Tuvimos un problema al armar tu declaración jurada. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'

type SolicitudDeDescarga = { readonly sesion: string }

// El PDF va en base64: la página lo descarga sin que el egresado necesite acceso a Drive.
type RespuestaDeDescarga =
  | { readonly descargado: true; readonly mensaje: string; readonly contenido: string }
  | { readonly descargado: false; readonly mensaje: string; readonly sesionVencida?: true }

// Un código vencido (la caché lo borra a la hora, o antes) y uno inventado se tratan igual.
const SESION_VENCIDA = {
  descargado: false,
  sesionVencida: true,
  mensaje: MENSAJE_SESION_VENCIDA,
} as const

// Arma la DJ con los datos del egresado y su firma vigente, la convierte en PDF, la
// guarda en la carpeta privada, en lugar de la anterior, y la entrega a la página.
// Es asíncrona porque pdf-lib lo es (H7b). Apps Script procesa las tareas pendientes al
// vaciarse la pila, antes de responder a la página.
export async function descargarDeclaracion(datos: unknown): Promise<RespuestaDeDescarga> {
  const solicitud = leerDescarga(datos)
  if (solicitud === null) return SESION_VENCIDA
  try {
    return await descargarConLaSesion(solicitud)
  } catch (error) {
    // Al registro va solo el error técnico, nunca el documento ni los datos de la DJ.
    console.error('No se pudo armar la declaración jurada en PDF.', String(error))
    return { descargado: false, mensaje: MENSAJE_ERROR_AL_DESCARGAR }
  }
}

async function descargarConLaSesion({ sesion }: SolicitudDeDescarga): Promise<RespuestaDeDescarga> {
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) return SESION_VENCIDA
  // Solo descarga la DJ quien la aceptó en esta misma sesión. Si la caché perdió la
  // marca, en la página la DJ ya no se ve: se vuelve al ingreso para aceptarla de nuevo.
  if (CacheService.getScriptCache().get(PREFIJO_DE_DECLARACION + sesion) !== DECLARACION_ACEPTADA) {
    return { descargado: false, sesionVencida: true, mensaje: MENSAJE_DECLARACION_SIN_ACEPTAR }
  }
  const propiedades = PropertiesService.getScriptProperties()
  const egresado = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades)).find(
    (candidato) => candidato.documento === documento,
  )
  if (!egresado) throw new Error('No se encontró en BD_Egresados al egresado de la sesión.')
  const pestana = abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_DOCUMENTOS_SUBIDOS)
  // Joel (13/12, pregunta 31): la DJ se arma al final, con los dos archivos ya subidos.
  const idDeLaFirma = archivoVigente(pestana, documento, 'firma')
  const idDelDocumentoDeIdentidad = archivoVigente(pestana, documento, 'documentoDeIdentidad')
  if (idDeLaFirma === undefined || idDelDocumentoDeIdentidad === undefined) {
    return { descargado: false, mensaje: MENSAJE_FALTAN_DOCUMENTOS }
  }
  // Pregunta 34: quien entra solo con el documento y la fecha de nacimiento de otro no se
  // lleva su firma ni sus datos completos.
  if (CacheService.getScriptCache().get(PREFIJO_DE_FIRMA + sesion) !== FIRMA_SUBIDA) {
    return { descargado: false, mensaje: MENSAJE_FIRMA_DE_OTRA_SESION }
  }
  // Antes de lo más pesado (leer la firma y convertir), para no trabajar de balde. El
  // guardado lo vuelve a revisar con el candado puesto.
  if (llegoAlTopeDeSubidas(pestana, documento)) {
    return { descargado: false, mensaje: MENSAJE_LIMITE_DE_DESCARGAS }
  }
  const firma = DriveApp.getFileById(idDeLaFirma).getBlob()
  const html = declaracionParaImprimir({
    egresado,
    fecha: new Date(),
    firma: { tipo: firma.getContentType() ?? '', base64: Utilities.base64Encode(firma.getBytes()) },
  })
  const declaracion = HtmlService.createHtmlOutput(html).getAs(TIPO_PDF).getBytes()
  // H7b (Joel, 14/12): en la carpeta queda un solo PDF, la DJ y después el documento.
  const declaracionConDocumento = await conElDocumentoSiSePuede(declaracion, idDelDocumentoDeIdentidad)
  // Sin guardarla, la USMP no tendría la DJ firmada: tampoco se entrega.
  if (!guardarEnLugarDelAnterior(documento, 'declaracionJurada', declaracionConDocumento, 'pdf')) {
    return { descargado: false, mensaje: MENSAJE_LIMITE_DE_DESCARGAS }
  }
  // Joel (pregunta 36): el egresado descarga solo su DJ. Así, quien conozca el DNI y la
  // fecha de nacimiento de otro no se lleva la imagen de su documento.
  return {
    descargado: true,
    mensaje: MENSAJE_DECLARACION_LISTA,
    contenido: Utilities.base64Encode(declaracion),
  }
}

// La DJ con el documento de identidad. Si el documento no se puede leer (dañado, o un PDF
// con contraseña), la DJ sola: el egresado no tiene por qué quedarse sin su DJ, y el
// documento sigue en la carpeta tal como lo subió, para que el equipo lo revise.
async function conElDocumentoSiSePuede(
  declaracion: GoogleAppsScript.Byte[],
  idDelDocumentoDeIdentidad: string,
): Promise<GoogleAppsScript.Byte[]> {
  const documentoDeIdentidad = DriveApp.getFileById(idDelDocumentoDeIdentidad).getBlob().getBytes()
  try {
    return conSigno(
      await unirDeclaracionYDocumento(sinSigno(declaracion), paraUnir(documentoDeIdentidad)),
    )
  } catch (error) {
    if (!(error instanceof DocumentoIlegible)) throw error
    // El motivo es un texto fijo de la app y el archivo va por su ID en Drive: nunca el
    // número de documento ni el nombre.
    console.error(
      `Se guardó la DJ sin el documento de identidad, que no se pudo leer (${error.motivo}). Archivo:`,
      idDelDocumentoDeIdentidad,
    )
    return declaracion
  }
}

// El documento de identidad, con el formato que reconoció H6 por sus primeros bytes. Si
// alguien lo cambió a mano en Drive, puede que ya no sea ninguno de los tres.
function paraUnir(bytes: GoogleAppsScript.Byte[]): DocumentoDeIdentidad {
  const revision = revisarArchivo('documentoDeIdentidad', bytes)
  if (!revision.valido) throw new DocumentoIlegible('no es PDF, PNG ni JPG')
  return { formato: revision.formato, bytes: sinSigno(bytes) }
}

// Apps Script entrega y recibe los bytes con signo (de -128 a 127); pdf-lib, sin signo
// (de 0 a 255).
function sinSigno(bytes: GoogleAppsScript.Byte[]): Uint8Array {
  return Uint8Array.from(bytes, (byte) => byte & 0xff)
}

function conSigno(bytes: Uint8Array): GoogleAppsScript.Byte[] {
  return Array.from(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength))
}

// Lo que llega del navegador puede venir manipulado: solo un código de sesión de largo
// razonable. Lo demás se trata como un código inventado.
function leerDescarga(datos: unknown): SolicitudDeDescarga | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { sesion } = datos as Record<string, unknown>
  if (!esTextoCorto(sesion, LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO)) return null
  return { sesion }
}
