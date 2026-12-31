// H6: el egresado sube su documento de identidad y su firma a la carpeta privada.
import { estaPreinscrito } from '../preinscripcion/preinscripciones.ts'
import {
  archivoVigente,
  filaDelDocumentoSubido,
  nombreDelArchivo,
  subidasDesde,
} from '../subir-documentos/documentos-subidos.ts'
import type { DocumentoGuardado } from '../subir-documentos/documentos-subidos.ts'
import { BYTES_MAXIMOS_POR_ARCHIVO, revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import type { CualDocumento, Formato } from '../subir-documentos/revisar-archivo.ts'
import {
  abrirPestana,
  abrirPreinscripciones,
  agregarFilaComoTexto,
  conElCandado,
  esTextoCorto,
  exigirHoraDeLima,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
  propiedadObligatoria,
} from './compartido.ts'
import type { Propiedades } from './compartido.ts'
import {
  DECLARACION_ACEPTADA,
  documentoDeLaSesion,
  esCodigoDeSesion,
  MENSAJE_SESION_VENCIDA,
  PREFIJO_DE_DECLARACION,
  PREFIJO_DE_FIRMA,
  SEGUNDOS_DE_SESION,
} from './sesion.ts'

// La carpeta privada de Drive donde van el documento de identidad y la firma (H6), y la
// DJ en PDF (H7).
const PROPIEDAD_ID_CARPETA_DOCUMENTOS = 'ID_CARPETA_DOCUMENTOS'
export const PESTANA_DOCUMENTOS_SUBIDOS = 'Documentos subidos'
export const TIPOS_MIME: Readonly<Record<Formato, string>> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
}
export const MENSAJE_ARCHIVO_ILEGIBLE =
  'No pudimos leer el archivo. Elige otro archivo e inténtalo de nuevo.'
export const MENSAJE_ERROR_AL_SUBIR =
  'Tuvimos un problema al guardar tu archivo. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'
const MENSAJE_DECLARACION_SIN_ACEPTAR =
  'Primero acepta la declaración jurada para subir tus documentos.'
const MENSAJE_PREINSCRIPCION_CONFIRMADA =
  'Tu preinscripción ya está confirmada: ya no puedes cambiar tu documento de identidad ni tu firma.'
const MENSAJES_DE_ARCHIVO_RECIBIDO: Readonly<Record<CualDocumento, string>> = {
  documentoDeIdentidad: 'Recibimos tu documento de identidad.',
  firma: 'Recibimos tu firma.',
}

// También la del comprobante de pago (H10).
export type RespuestaDeSubida =
  | { readonly subido: true; readonly mensaje: string }
  | { readonly subido: false; readonly mensaje: string; readonly sesionVencida?: true }

type SolicitudDeSubida = {
  readonly sesion: string
  readonly cual: CualDocumento
  // El archivo en base64: el nombre que tenía en la computadora del egresado no llega.
  readonly contenido: string
}

// H6: el egresado sube su documento de identidad o su firma. El archivo va a la
// carpeta privada de Drive con un nombre sin datos personales.
export function subirDocumento(datos: unknown): RespuestaDeSubida {
  const solicitud = leerSubida(datos)
  if (!solicitud) return { subido: false, mensaje: MENSAJE_ARCHIVO_ILEGIBLE }
  try {
    return subirConLaSesion(solicitud)
  } catch (error) {
    // Al registro va solo el error técnico, nunca el documento ni el archivo.
    console.error('No se pudo guardar un archivo subido.', String(error))
    return { subido: false, mensaje: MENSAJE_ERROR_AL_SUBIR }
  }
}

function subirConLaSesion(solicitud: SolicitudDeSubida): RespuestaDeSubida {
  const { sesion, cual, contenido } = solicitud
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) {
    return { subido: false, sesionVencida: true, mensaje: MENSAJE_SESION_VENCIDA }
  }
  // Joel (13/12, pregunta 31): primero la DJ y después el documento y la firma.
  const estadoDeLaDeclaracion = CacheService.getScriptCache().get(PREFIJO_DE_DECLARACION + sesion)
  // Si la caché perdió la marca, en la página la DJ ya no se ve: se vuelve al ingreso
  // para aceptarla de nuevo.
  if (estadoDeLaDeclaracion !== DECLARACION_ACEPTADA) {
    return { subido: false, sesionVencida: true, mensaje: MENSAJE_DECLARACION_SIN_ACEPTAR }
  }
  // Con la preinscripción confirmada, Pagos emite el recibo con lo que el egresado subió
  // y la carpeta ya guarda su DJ con esos archivos (H8).
  const propiedades = PropertiesService.getScriptProperties()
  if (estaPreinscrito(abrirPreinscripciones(propiedades), documento)) {
    return { subido: false, mensaje: MENSAJE_PREINSCRIPCION_CONFIRMADA }
  }
  const bytes = Utilities.base64Decode(contenido)
  const revision = revisarArchivo(cual, bytes)
  if (!revision.valido) return { subido: false, mensaje: revision.mensaje }
  const guardado = guardarEnLugarDelAnterior(documento, cual, bytes, revision.formato)
  if (guardado === 'yaPreinscrito') return { subido: false, mensaje: MENSAJE_PREINSCRIPCION_CONFIRMADA }
  if (guardado === 'llegoAlTope') return { subido: false, mensaje: MENSAJE_LIMITE_DE_SUBIDAS }
  // La DJ con la firma solo se descarga en la sesión en que se subió la firma (H7), y solo
  // con esa firma (H22).
  if (cual === 'firma') {
    CacheService.getScriptCache().put(PREFIJO_DE_FIRMA + sesion, guardado.id, SEGUNDOS_DE_SESION)
  }
  return { subido: true, mensaje: MENSAJES_DE_ARCHIVO_RECIBIDO[cual] }
}

// Los archivos que van a la papelera siguen ocupando el Drive de la cuenta dueña por
// 30 días: con un tope por egresado, nadie lo llena subiendo una y otra vez.
export const SUBIDAS_MAXIMAS_EN_24_HORAS = 10
const MILISEGUNDOS_EN_24_HORAS = 24 * 60 * 60 * 1000
const MENSAJE_LIMITE_DE_SUBIDAS =
  `Llegaste al límite de ${SUBIDAS_MAXIMAS_EN_24_HORAS} archivos en 24 horas. ` +
  'Vuelve a intentarlo mañana o escríbenos por WhatsApp.'

// Cuenta lo que el egresado guardó en las últimas 24 horas: archivos subidos y DJ.
export function llegoAlTopeDeSubidas(
  pestana: GoogleAppsScript.Spreadsheet.Sheet,
  documento: string,
): boolean {
  const haceUnDia = new Date(Date.now() - MILISEGUNDOS_EN_24_HORAS)
  return subidasDesde(pestana, documento, haceUnDia) >= SUBIDAS_MAXIMAS_EN_24_HORAS
}

// Guarda el archivo en la carpeta privada, lo anota en "Documentos subidos" y manda
// a la papelera el que reemplaza. No guarda nada si el egresado ya llegó al tope de
// subidas o ya está preinscrito (H8). También guarda el PDF de la DJ (H7). Devuelve el ID
// del archivo nuevo en Drive.
export function guardarEnLugarDelAnterior(
  documento: string,
  cual: DocumentoGuardado,
  bytes: GoogleAppsScript.Byte[],
  formato: Formato,
): { readonly id: string } | 'llegoAlTope' | 'yaPreinscrito' {
  const propiedades = PropertiesService.getScriptProperties()
  const carpeta = abrirCarpetaPrivada(propiedades)
  const pestana = abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_DOCUMENTOS_SUBIDOS)
  exigirHoraDeLima(pestana)
  // Dos subidas a la vez leerían el mismo archivo anterior y una dejaría el suyo fuera
  // de la papelera: de la lectura al reemplazo, de a una subida.
  return conElCandado(() => {
    // Con el mismo candado con que se anota la preinscripción: si otra pestaña la confirmó
    // mientras tanto, la DJ firmada ya quedó en la carpeta con los archivos anteriores.
    if (estaPreinscrito(abrirPreinscripciones(propiedades), documento)) return 'yaPreinscrito'
    if (llegoAlTopeDeSubidas(pestana, documento)) {
      console.warn(`Un egresado llegó al límite de ${SUBIDAS_MAXIMAS_EN_24_HORAS} archivos en 24 horas.`)
      return 'llegoAlTope'
    }
    const anterior = archivoVigente(pestana, documento, cual)
    const [titulos = []] = pestana.getDataRange().getValues()
    const nombre = nombreDelArchivo(cual, formato, Utilities.getUuid())
    const archivo = carpeta.createFile(Utilities.newBlob(bytes, TIPOS_MIME[formato], nombre))
    try {
      agregarFilaComoTexto(
        pestana,
        filaDelDocumentoSubido(titulos, documento, cual, archivo.getId(), new Date()),
      )
    } catch (error) {
      // Sin su fila, nadie sabría de quién es el archivo: no se deja en la carpeta.
      archivo.setTrashed(true)
      throw error
    }
    // El nuevo reemplaza al anterior: la papelera de Drive lo borra a los 30 días, así
    // no quedan copias de más del documento de identidad.
    if (anterior !== undefined) mandarALaPapelera(anterior)
    return { id: archivo.getId() }
  })
}

// El archivo nuevo ya quedó guardado y anotado: si el anterior no se puede mandar a la
// papelera (por ejemplo, alguien lo borró a mano), el egresado no tiene por qué saberlo.
function mandarALaPapelera(idDelArchivo: string): void {
  try {
    DriveApp.getFileById(idDelArchivo).setTrashed(true)
  } catch (error) {
    // El ID del archivo no dice de quién es.
    console.warn(`No se pudo mandar a la papelera el archivo anterior ${idDelArchivo}.`, String(error))
  }
}

// La carpeta privada de los documentos (H6), que guarda también la DJ y los recibos.
export function abrirCarpetaPrivada(propiedades: Propiedades): GoogleAppsScript.Drive.Folder {
  const carpeta = DriveApp.getFolderById(
    propiedadObligatoria(propiedades, PROPIEDAD_ID_CARPETA_DOCUMENTOS),
  )
  exigirCarpetaPrivada(carpeta)
  return carpeta
}

// Los archivos heredan el acceso de la carpeta: compartida con un enlace o con todo
// el dominio, cualquiera vería los documentos de identidad. Los enumerados de
// Apps Script se comparan por su nombre.
function exigirCarpetaPrivada(carpeta: GoogleAppsScript.Drive.Folder): void {
  const acceso = String(carpeta.getSharingAccess())
  if (acceso !== String(DriveApp.Access.PRIVATE)) {
    throw new Error(
      `La carpeta de documentos está compartida (${acceso}) y debe ser privada. ` +
        'Deja su acceso general en "Restringido".',
    )
  }
}

const DOCUMENTOS_QUE_SE_SUBEN: readonly unknown[] = ['documentoDeIdentidad', 'firma']
// Un archivo de 10 MB ocupa en base64 4 caracteres por cada 3 bytes. Lo que pasa
// de ahí no se lee: así nadie hace trabajar al servidor con un texto enorme.
const LONGITUD_MAXIMA_DEL_CONTENIDO = 4 * Math.ceil(BYTES_MAXIMOS_POR_ARCHIVO / 3)
const SOLO_BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

// Lo que llega del navegador puede venir manipulado: un código de sesión, cuál de
// los dos documentos es y el archivo en base64, de largo razonable.
function leerSubida(datos: unknown): SolicitudDeSubida | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { sesion, cual, contenido } = datos as Record<string, unknown>
  if (!esCodigoDeSesion(sesion)) return null
  if (!DOCUMENTOS_QUE_SE_SUBEN.includes(cual)) return null
  if (!esArchivoEnBase64(contenido)) return null
  return { sesion, cual: cual as CualDocumento, contenido }
}

// Un archivo en base64 de hasta 10 MB. Lo usan también los recibos del panel (H9).
export function esArchivoEnBase64(contenido: unknown): contenido is string {
  if (!esTextoCorto(contenido, LONGITUD_MAXIMA_DEL_CONTENIDO)) return false
  // Un base64 completo tiene un largo múltiplo de 4: si no, llegó cortado.
  return SOLO_BASE64.test(contenido) && contenido.length % 4 === 0
}
