// Puntos de entrada de la app en Apps Script. Son las únicas funciones que el
// paquete deja a la vista (ver src/empaquetado/empaquetar.ts).

import { leerConvocatorias } from '../calendario/bd-calendario.ts'
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import {
  aplicarDatosActualizados,
  filaDeDatosActualizados,
  leerDatosActualizados,
} from '../confirmar-datos/datos-actualizados.ts'
import { revisarCambios } from '../confirmar-datos/datos-de-contacto.ts'
import type { DatosDeContacto } from '../confirmar-datos/datos-de-contacto.ts'
import {
  datosDeLaDeclaracion,
  MENSAJE_SIN_ACEPTAR,
  revisarAceptacion,
} from '../declaracion-jurada/declaracion-jurada.ts'
import type {
  DatosDeLaDeclaracion,
  SolicitudDeAceptacion,
} from '../declaracion-jurada/declaracion-jurada.ts'
import { filaDeLaDeclaracion } from '../declaracion-jurada/declaraciones-juradas.ts'
import { leerEgresados } from '../ingreso/bd-egresados.ts'
import { leerDocumentosConDeuda } from '../ingreso/deudas.ts'
import { estaVencido, ingresar } from '../ingreso/ingresar.ts'
import type { IntentosFallidos, RegistroDeIntentos } from '../ingreso/ingresar.ts'
import { normalizarDocumento } from '../ingreso/reconocer-egresado.ts'
import type {
  Egresado,
  ResultadoDeIngreso,
  SolicitudDeIngreso,
} from '../ingreso/reconocer-egresado.ts'
import { estanAbiertasLasInscripciones, MENSAJE_INSCRIPCIONES_CERRADAS } from '../ingreso/requisitos.ts'
import {
  archivoVigente,
  filaDelDocumentoSubido,
  nombreDelArchivo,
  subidasDesde,
} from '../subir-documentos/documentos-subidos.ts'
import { BYTES_MAXIMOS_POR_ARCHIVO, revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import type { CualDocumento, Formato } from '../subir-documentos/revisar-archivo.ts'

type Propiedades = GoogleAppsScript.Properties.Properties

const PAGINA_DE_INGRESO = 'ingreso'
const TITULO_DE_LA_PAGINA = 'Inscripción | Taller Trabajo de Investigación'
const PROPIEDAD_ID_BD_EGRESADOS = 'ID_BD_EGRESADOS'
const PROPIEDAD_ID_BD_INSCRIPCIONES = 'ID_BD_INSCRIPCIONES'
const PROPIEDAD_ID_BD_CALENDARIO = 'ID_BD_CALENDARIO'
const PESTANA_BD_CALENDARIO = 'BD_Calendario'
// La landing pide las fechas con ?datos=calendario.
const PEDIDO_DE_FECHAS = 'calendario'
const PROPIEDAD_SECRETO_INTENTOS = 'SECRETO_INTENTOS'
// Solo en la copia de prueba, con "si": abre las inscripciones antes del 21/12
// para la demostración con datos ficticios. Nunca en la app con datos reales.
const PROPIEDAD_ABRIR_ANTES_PARA_PRUEBAS = 'ABRIR_ANTES_PARA_PRUEBAS'
const AVISO_APERTURA_ANTICIPADA =
  'Inscripciones abiertas antes del 21/12/2026 por ABRIR_ANTES_PARA_PRUEBAS: ' +
  'úsala solo en la copia de prueba, nunca con datos reales.'
const PESTANA_BD_EGRESADOS = 'BD_Egresados'
const PESTANA_DEUDAS = 'Deudas'
const PESTANA_DATOS_ACTUALIZADOS = 'Datos actualizados'
const PESTANA_DECLARACIONES_JURADAS = 'Declaraciones juradas'
const PESTANA_DOCUMENTOS_SUBIDOS = 'Documentos subidos'
const MENSAJE_DECLARACION_ACEPTADA = 'Gracias. Registramos que aceptaste la declaración jurada.'
// En la caché, por sesión: la DJ que confirmarDatos mostró (H5).
const PREFIJO_DE_DECLARACION = 'declaracion_'
const DECLARACION_MOSTRADA = 'mostrada'
const DECLARACION_ACEPTADA = 'aceptada'
const ZONA_HORARIA_DE_LIMA = 'America/Lima'
const MENSAJE_DECLARACION_NO_MOSTRADA = 'Primero confirma tus datos para ver la declaración jurada.'
const MENSAJE_ERROR_AL_ACEPTAR =
  'Tuvimos un problema al registrar tu aceptación. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'
// La carpeta privada de Drive donde van el documento de identidad y la firma (H6).
const PROPIEDAD_ID_CARPETA_DOCUMENTOS = 'ID_CARPETA_DOCUMENTOS'
const TIPOS_MIME: Readonly<Record<Formato, string>> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
}
const MENSAJE_ARCHIVO_ILEGIBLE =
  'No pudimos leer el archivo. Elige otro archivo e inténtalo de nuevo.'
const MENSAJE_ERROR_AL_SUBIR =
  'Tuvimos un problema al guardar tu archivo. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'
const MENSAJE_DECLARACION_SIN_ACEPTAR =
  'Primero acepta la declaración jurada para subir tus documentos.'
const MENSAJES_DE_ARCHIVO_RECIBIDO: Readonly<Record<CualDocumento, string>> = {
  documentoDeIdentidad: 'Recibimos tu documento de identidad.',
  firma: 'Recibimos tu firma.',
}
const PREFIJO_DE_INTENTOS = 'intentos_'
const PREFIJO_DE_SESION = 'sesion_'
const SEGUNDOS_DE_SESION = 60 * 60
const PROPIEDAD_ULTIMA_LIMPIEZA = 'ultima_limpieza_de_intentos'
const MILISEGUNDOS_ENTRE_LIMPIEZAS = 60 * 60 * 1000
const ESPERA_MAXIMA_POR_EL_CANDADO_MS = 10_000
const LONGITUD_MAXIMA_DE_UN_DATO = 30
const MENSAJE_DATOS_ILEGIBLES =
  'Revisa tus datos: escribe solo tu número de documento y tu fecha de nacimiento.'
const MENSAJE_DATOS_CONFIRMADOS = 'Gracias. Tus datos están confirmados.'
const MENSAJE_ERROR_AL_CONFIRMAR =
  'Tuvimos un problema al guardar tus datos. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'
// Alcanza para nombres compuestos y correos largos; el código de sesión mide 36.
const LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO = 100
const MENSAJE_DATOS_DE_CONTACTO_ILEGIBLES =
  'Revisa tus datos: escribe solo tus nombres, tus apellidos, tu correo y tu celular.'
const MENSAJE_ERROR_INESPERADO =
  'Tuvimos un problema al revisar tus datos. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'

export function doGet(
  evento?: GoogleAppsScript.Events.DoGet,
): GoogleAppsScript.HTML.HtmlOutput | GoogleAppsScript.Content.TextOutput {
  if (evento?.parameter?.datos === PEDIDO_DE_FECHAS) return fechasDeLaConvocatoriaVigente()
  return HtmlService.createHtmlOutputFromFile(PAGINA_DE_INGRESO)
    .setTitle(TITULO_DE_LA_PAGINA)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

// Las fechas que muestra la landing, ya escritas en palabras. Son datos públicos: no
// lleva nada de los egresados. Sin fechas que dar, la landing deja las suyas.
function fechasDeLaConvocatoriaVigente(): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(leerFechasParaLaLanding())).setMimeType(
    ContentService.MimeType.JSON,
  )
}

function leerFechasParaLaLanding(): Partial<FechasEnPalabras> {
  try {
    const propiedades = PropertiesService.getScriptProperties()
    const hoja = abrirPestana(propiedades, PROPIEDAD_ID_BD_CALENDARIO, PESTANA_BD_CALENDARIO)
    const zonaHoraria = hoja.getParent().getSpreadsheetTimeZone()
    const convocatorias = leerConvocatorias(hoja, (aviso) => console.warn(aviso))
    const convocatoria = convocatoriaVigente(convocatorias, new Date())
    return convocatoria ? convocatoriaEnPalabras(convocatoria, zonaHoraria) : {}
  } catch (error) {
    // Por ejemplo, falta la propiedad ID_BD_CALENDARIO o una columna de la hoja.
    console.error('No se pudieron leer las fechas de BD_Calendario.', String(error))
    return {}
  }
}

// Quien puede inscribirse recibe además un código de sesión para los pasos siguientes.
type RespuestaDeIngreso = ResultadoDeIngreso | (ResultadoDeIngreso & { readonly sesion: string })

export function ingresarALaApp(datos: unknown): RespuestaDeIngreso {
  const solicitud = leerSolicitud(datos)
  if (!solicitud) return { reconocido: false, mensaje: MENSAJE_DATOS_ILEGIBLES }
  try {
    return abrirSesion(ingresarConElCandado(solicitud), normalizarDocumento(solicitud.documento))
  } catch (error) {
    // Al registro va solo el error técnico, nunca el documento ni la fecha.
    console.error('No se pudo atender un ingreso.', String(error))
    return { reconocido: false, mensaje: MENSAJE_ERROR_INESPERADO }
  }
}

// Los intentos se leen y guardan de a un ingreso a la vez: si dos llegan juntos
// con el mismo documento, el segundo debe ver el intento fallido que guardó el
// primero. Las hojas, que es lo lento, se leen antes, sin el candado.
function ingresarConElCandado(solicitud: SolicitudDeIngreso): ResultadoDeIngreso {
  const propiedades = PropertiesService.getScriptProperties()
  const abrirAntesParaPruebas = propiedades.getProperty(PROPIEDAD_ABRIR_ANTES_PARA_PRUEBAS) === 'si'
  // Fuera de fechas no hace falta abrir las hojas: se ahorra tiempo y cuota, y una
  // hoja mal configurada no cambia el mensaje de "inscripciones cerradas".
  const alLlegar = new Date()
  if (!estanAbiertasLasInscripciones(alLlegar, abrirAntesParaPruebas)) {
    return { reconocido: false, mensaje: MENSAJE_INSCRIPCIONES_CERRADAS }
  }
  // Si la propiedad quedara puesta en la app con datos reales, el registro lo delata.
  if (!estanAbiertasLasInscripciones(alLlegar)) console.warn(AVISO_APERTURA_ANTICIPADA)
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const conDeuda = leerDocumentosConDeuda(
    abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_DEUDAS),
    (aviso) => console.warn(aviso),
  )
  const candado = LockService.getScriptLock()
  candado.waitLock(ESPERA_MAXIMA_POR_EL_CANDADO_MS)
  try {
    const ahora = new Date()
    borrarIntentosVencidos(propiedades, ahora)
    const intentos = registroEnPropiedades(propiedades)
    return ingresar(solicitud, { egresados, intentos, ahora, conDeuda, abrirAntesParaPruebas })
  } finally {
    candado.releaseLock()
  }
}

// BD_Egresados con lo que cada egresado corrigió (H4) por encima de lo que trae de Admisión.
function leerEgresadosAlDia(
  propiedades: Propiedades,
  pestanaDeDatosActualizados: GoogleAppsScript.Spreadsheet.Sheet,
): Egresado[] {
  return aplicarDatosActualizados(
    leerEgresados(
      abrirPestana(propiedades, PROPIEDAD_ID_BD_EGRESADOS, PESTANA_BD_EGRESADOS),
      (aviso) => console.warn(aviso),
    ),
    leerDatosActualizados(pestanaDeDatosActualizados),
  )
}

function abrirDatosActualizados(propiedades: Propiedades): GoogleAppsScript.Spreadsheet.Sheet {
  return abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_DATOS_ACTUALIZADOS)
}

// Los pasos siguientes (H4 en adelante) mandan este código y nunca el documento:
// así nadie puede actuar sobre los datos de otra persona escribiendo su documento.
// La caché del script guarda a qué documento corresponde. Puede borrarlo antes de
// tiempo: entonces el egresado vuelve a entrar.
function abrirSesion(resultado: ResultadoDeIngreso, documento: string): RespuestaDeIngreso {
  if (!resultado.reconocido || !resultado.puedeInscribirse) return resultado
  const sesion = Utilities.getUuid()
  CacheService.getScriptCache().put(PREFIJO_DE_SESION + sesion, documento, SEGUNDOS_DE_SESION)
  return { ...resultado, sesion }
}

// Quien confirma sus datos sigue a la DJ (H5): recibe los datos que ella lleva.
type RespuestaDeConfirmacion =
  | {
      readonly confirmado: true
      readonly mensaje: string
      readonly declaracion: DatosDeLaDeclaracion
    }
  | { readonly confirmado: false; readonly mensaje: string; readonly sesionVencida?: true }

// Un código vencido (la caché lo borra a la hora, o antes) y uno inventado se tratan igual.
const MENSAJE_SESION_VENCIDA =
  'Tu sesión venció. Vuelve a ingresar con tu documento y tu fecha de nacimiento.'
const SESION_VENCIDA = {
  confirmado: false,
  sesionVencida: true,
  mensaje: MENSAJE_SESION_VENCIDA,
} as const

// El documento del egresado que abrió la sesión, o null si el código venció o es inventado.
function documentoDeLaSesion(sesion: string): string | null {
  return CacheService.getScriptCache().get(PREFIJO_DE_SESION + sesion)
}

type SolicitudDeConfirmacion = DatosDeContacto & { readonly sesion: string }

// H4: el egresado confirma o corrige sus datos de contacto. Los datos corregidos se
// guardan en "Datos actualizados" (BD_Inscripciones) y no en BD_Egresados, que se
// arma con fórmulas desde Admisión: escribir encima las rompería.
export function confirmarDatos(datos: unknown): RespuestaDeConfirmacion {
  const solicitud = leerConfirmacion(datos)
  if (!solicitud) return { confirmado: false, mensaje: MENSAJE_DATOS_DE_CONTACTO_ILEGIBLES }
  try {
    return confirmarConLaSesion(solicitud)
  } catch (error) {
    // Al registro va solo el error técnico, nunca los datos del egresado.
    console.error('No se pudieron confirmar los datos.', String(error))
    return { confirmado: false, mensaje: MENSAJE_ERROR_AL_CONFIRMAR }
  }
}

function confirmarConLaSesion(solicitud: SolicitudDeConfirmacion): RespuestaDeConfirmacion {
  const { sesion, ...propuestos } = solicitud
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) return SESION_VENCIDA
  const propiedades = PropertiesService.getScriptProperties()
  const pestanaDeDatosActualizados = abrirDatosActualizados(propiedades)
  const egresados = leerEgresadosAlDia(propiedades, pestanaDeDatosActualizados)
  const egresado = egresados.find((candidato) => candidato.documento === documento)
  if (!egresado) return SESION_VENCIDA
  const revision = revisarCambios(egresado, propuestos)
  if (!revision.valido) return { confirmado: false, mensaje: revision.mensaje }
  if (Object.keys(revision.cambios).length > 0) {
    const [titulos = []] = pestanaDeDatosActualizados.getDataRange().getValues()
    pestanaDeDatosActualizados.appendRow(
      filaDeDatosActualizados(titulos, documento, new Date(), revision.cambios),
    )
  }
  // Solo se puede aceptar la DJ que el servidor mostró en esta sesión.
  CacheService.getScriptCache().put(
    PREFIJO_DE_DECLARACION + sesion,
    DECLARACION_MOSTRADA,
    SEGUNDOS_DE_SESION,
  )
  return {
    confirmado: true,
    mensaje: MENSAJE_DATOS_CONFIRMADOS,
    declaracion: datosDeLaDeclaracion({ ...egresado, ...revision.cambios }),
  }
}

type RespuestaDeAceptacion =
  | { readonly aceptado: true; readonly mensaje: string }
  | { readonly aceptado: false; readonly mensaje: string; readonly sesionVencida?: true }

type SolicitudDeAceptacionConSesion = SolicitudDeAceptacion & { readonly sesion: string }

// H5: el egresado lee la declaración jurada (Anexo 3) y marca "Acepto". Cada
// aceptación agrega una fila a "Declaraciones juradas" (BD_Inscripciones).
export function aceptarDeclaracion(datos: unknown): RespuestaDeAceptacion {
  const leida = leerAceptacion(datos)
  if (!leida) return { aceptado: false, mensaje: MENSAJE_SIN_ACEPTAR }
  try {
    return aceptarConLaSesion(leida)
  } catch (error) {
    // Al registro va solo el error técnico, nunca el documento.
    console.error('No se pudo registrar la aceptación de la declaración jurada.', String(error))
    return { aceptado: false, mensaje: MENSAJE_ERROR_AL_ACEPTAR }
  }
}

function aceptarConLaSesion(leida: SolicitudDeAceptacionConSesion): RespuestaDeAceptacion {
  const { sesion, ...solicitud } = leida
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) {
    return { aceptado: false, sesionVencida: true, mensaje: MENSAJE_SESION_VENCIDA }
  }
  const cache = CacheService.getScriptCache()
  const estadoDeLaDeclaracion = cache.get(PREFIJO_DE_DECLARACION + sesion)
  if (estadoDeLaDeclaracion === null) {
    return { aceptado: false, mensaje: MENSAJE_DECLARACION_NO_MOSTRADA }
  }
  const revision = revisarAceptacion(solicitud)
  if (!revision.valido) return { aceptado: false, mensaje: revision.mensaje }
  if (estadoDeLaDeclaracion === DECLARACION_ACEPTADA) {
    return { aceptado: true, mensaje: MENSAJE_DECLARACION_ACEPTADA }
  }
  const pestana = abrirPestana(
    PropertiesService.getScriptProperties(),
    PROPIEDAD_ID_BD_INSCRIPCIONES,
    PESTANA_DECLARACIONES_JURADAS,
  )
  exigirHoraDeLima(pestana)
  const [titulos = []] = pestana.getDataRange().getValues()
  pestana.appendRow(filaDeLaDeclaracion(titulos, documento, new Date()))
  cache.put(PREFIJO_DE_DECLARACION + sesion, DECLARACION_ACEPTADA, SEGUNDOS_DE_SESION)
  return { aceptado: true, mensaje: MENSAJE_DECLARACION_ACEPTADA }
}

type RespuestaDeSubida =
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
  const bytes = Utilities.base64Decode(contenido)
  const revision = revisarArchivo(cual, bytes)
  if (!revision.valido) return { subido: false, mensaje: revision.mensaje }
  if (!guardarEnLugarDelAnterior(documento, cual, bytes, revision.formato)) {
    return { subido: false, mensaje: MENSAJE_LIMITE_DE_SUBIDAS }
  }
  return { subido: true, mensaje: MENSAJES_DE_ARCHIVO_RECIBIDO[cual] }
}

// Los archivos que van a la papelera siguen ocupando el Drive de la cuenta dueña por
// 30 días: con un tope por egresado, nadie lo llena subiendo una y otra vez.
const SUBIDAS_MAXIMAS_EN_24_HORAS = 10
const MILISEGUNDOS_EN_24_HORAS = 24 * 60 * 60 * 1000
const MENSAJE_LIMITE_DE_SUBIDAS =
  `Llegaste al límite de ${SUBIDAS_MAXIMAS_EN_24_HORAS} archivos en 24 horas. ` +
  'Vuelve a intentarlo mañana o escríbenos por WhatsApp.'

// Guarda el archivo en la carpeta privada, lo anota en "Documentos subidos" y manda
// a la papelera el que reemplaza. false si el egresado ya llegó al tope de subidas.
function guardarEnLugarDelAnterior(
  documento: string,
  cual: CualDocumento,
  bytes: GoogleAppsScript.Byte[],
  formato: Formato,
): boolean {
  const propiedades = PropertiesService.getScriptProperties()
  const carpeta = DriveApp.getFolderById(
    propiedadObligatoria(propiedades, PROPIEDAD_ID_CARPETA_DOCUMENTOS),
  )
  exigirCarpetaPrivada(carpeta)
  const pestana = abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_DOCUMENTOS_SUBIDOS)
  exigirHoraDeLima(pestana)
  // Dos subidas a la vez leerían el mismo archivo anterior y una dejaría el suyo fuera
  // de la papelera: de la lectura al reemplazo, de a una subida.
  const candado = LockService.getScriptLock()
  candado.waitLock(ESPERA_MAXIMA_POR_EL_CANDADO_MS)
  try {
    const haceUnDia = new Date(Date.now() - MILISEGUNDOS_EN_24_HORAS)
    if (subidasDesde(pestana, documento, haceUnDia) >= SUBIDAS_MAXIMAS_EN_24_HORAS) {
      console.warn(`Un egresado llegó al límite de ${SUBIDAS_MAXIMAS_EN_24_HORAS} archivos en 24 horas.`)
      return false
    }
    const anterior = archivoVigente(pestana, documento, cual)
    const [titulos = []] = pestana.getDataRange().getValues()
    const nombre = nombreDelArchivo(cual, formato, Utilities.getUuid())
    const archivo = carpeta.createFile(Utilities.newBlob(bytes, TIPOS_MIME[formato], nombre))
    try {
      pestana.appendRow(filaDelDocumentoSubido(titulos, documento, cual, archivo.getId(), new Date()))
    } catch (error) {
      // Sin su fila, nadie sabría de quién es el archivo: no se deja en la carpeta.
      archivo.setTrashed(true)
      throw error
    }
    // El nuevo reemplaza al anterior: la papelera de Drive lo borra a los 30 días, así
    // no quedan copias de más del documento de identidad.
    if (anterior !== undefined) mandarALaPapelera(anterior)
    return true
  } finally {
    candado.releaseLock()
  }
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

// Sheets guarda la fecha y la hora en la zona del archivo: fuera de Lima, la hora
// de aceptación de la DJ o de subida de un archivo quedaría corrida.
function exigirHoraDeLima(pestana: GoogleAppsScript.Spreadsheet.Sheet): void {
  const zonaHoraria = pestana.getParent().getSpreadsheetTimeZone()
  if (zonaHoraria !== ZONA_HORARIA_DE_LIMA) {
    throw new Error(
      `BD_Inscripciones está en la zona horaria ${zonaHoraria} y debe estar en ` +
        `${ZONA_HORARIA_DE_LIMA}. Cámbiala en Archivo > Configuración.`,
    )
  }
}

// Decisión de Joel (12/12): los intentos de un documento se borran 24 horas
// después de su último fallo, aunque esa persona no vuelva a intentar. Revisar
// todo el almacén cuesta, así que se hace como mucho una vez por hora.
function borrarIntentosVencidos(propiedades: Propiedades, ahora: Date): void {
  const ultimaLimpieza = Number(propiedades.getProperty(PROPIEDAD_ULTIMA_LIMPIEZA))
  if (ahora.getTime() - ultimaLimpieza < MILISEGUNDOS_ENTRE_LIMPIEZAS) return
  for (const [clave, valor] of Object.entries(propiedades.getProperties())) {
    if (clave.startsWith(PREFIJO_DE_INTENTOS) && sePuedeBorrar(valor, ahora)) {
      propiedades.deleteProperty(clave)
    }
  }
  propiedades.setProperty(PROPIEDAD_ULTIMA_LIMPIEZA, String(ahora.getTime()))
}

// Un registro que no se puede leer (dañado o editado a mano) se borra como uno
// vencido: si no, haría fallar la limpieza y nadie podría entrar.
function sePuedeBorrar(valor: string, ahora: Date): boolean {
  try {
    const intentos: unknown = JSON.parse(valor)
    if (typeof intentos !== 'object' || intentos === null) return true
    return estaVencido(intentos as IntentosFallidos, ahora)
  } catch {
    return true
  }
}

// Lo que llega del navegador puede venir manipulado: solo se aceptan dos textos cortos.
function leerSolicitud(datos: unknown): SolicitudDeIngreso | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { documento, fechaNacimiento } = datos as Record<string, unknown>
  if (!esTextoCorto(documento) || !esTextoCorto(fechaNacimiento)) return null
  return { documento, fechaNacimiento }
}

function esTextoCorto(valor: unknown, longitudMaxima = LONGITUD_MAXIMA_DE_UN_DATO): valor is string {
  return typeof valor === 'string' && valor.length <= longitudMaxima
}

const CAMPOS_DE_LA_CONFIRMACION = [
  'sesion',
  'nombres',
  'apellidoPaterno',
  'apellidoMaterno',
  'correoPersonal',
  'celular',
] as const

// Lo que llega del navegador puede venir manipulado: solo se aceptan textos de
// largo razonable en cada campo.
function leerConfirmacion(datos: unknown): SolicitudDeConfirmacion | null {
  if (typeof datos !== 'object' || datos === null) return null
  const recibidos = datos as Record<string, unknown>
  const sonTextos = CAMPOS_DE_LA_CONFIRMACION.every((campo) =>
    esTextoCorto(recibidos[campo], LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO),
  )
  if (!sonTextos) return null
  return Object.fromEntries(
    CAMPOS_DE_LA_CONFIRMACION.map((campo) => [campo, recibidos[campo]]),
  ) as SolicitudDeConfirmacion
}

// Lo que llega del navegador puede venir manipulado: solo un código de sesión y un
// sí o un no.
function leerAceptacion(datos: unknown): SolicitudDeAceptacionConSesion | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { sesion, acepto } = datos as Record<string, unknown>
  if (!esTextoCorto(sesion, LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO)) return null
  if (typeof acepto !== 'boolean') return null
  return { sesion, acepto }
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
  if (!esTextoCorto(sesion, LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO)) return null
  if (!DOCUMENTOS_QUE_SE_SUBEN.includes(cual)) return null
  if (!esTextoCorto(contenido, LONGITUD_MAXIMA_DEL_CONTENIDO)) return null
  // Un base64 completo tiene un largo múltiplo de 4: si no, llegó cortado.
  if (!SOLO_BASE64.test(contenido) || contenido.length % 4 !== 0) return null
  return { sesion, cual: cual as CualDocumento, contenido }
}

// Los ID de las hojas y el secreto van en las propiedades del script, nunca en
// el repositorio. Sin ellos la app no puede atender a nadie con seguridad.
function propiedadObligatoria(propiedades: Propiedades, nombre: string): string {
  const valor = propiedades.getProperty(nombre)
  if (!valor) throw new Error(`Falta la propiedad del script ${nombre}.`)
  return valor
}

function abrirPestana(
  propiedades: Propiedades,
  propiedadDelId: string,
  pestana: string,
): GoogleAppsScript.Spreadsheet.Sheet {
  const id = propiedadObligatoria(propiedades, propiedadDelId)
  const hoja = SpreadsheetApp.openById(id).getSheetByName(pestana)
  if (!hoja) throw new Error(`No se encontró la pestaña ${pestana}`)
  return hoja
}

// Los intentos se guardan bajo una firma HMAC del documento, no bajo el documento:
// una captura o un registro de las propiedades no muestra qué documentos
// intentaron entrar. No protege de quien edite el proyecto, porque el secreto
// está en el mismo almacén: por eso la lista de editores debe ser mínima.
function registroEnPropiedades(propiedades: Propiedades): RegistroDeIntentos {
  const secreto = propiedadObligatoria(propiedades, PROPIEDAD_SECRETO_INTENTOS)
  const claveDe = (documento: string) =>
    PREFIJO_DE_INTENTOS + enHexadecimal(Utilities.computeHmacSha256Signature(documento, secreto))
  return {
    leer(documento) {
      const guardado = propiedades.getProperty(claveDe(documento))
      return guardado === null ? undefined : JSON.parse(guardado)
    },
    // Una cuenta en cero no se guarda: así las propiedades solo crecen con
    // documentos que fallaron, y no con cada egresado que entró bien.
    guardar(documento, intentos) {
      if (intentos.cantidad === 0) {
        propiedades.deleteProperty(claveDe(documento))
        return
      }
      propiedades.setProperty(claveDe(documento), JSON.stringify(intentos))
    },
  }
}

// Utilities entrega bytes con signo (de -128 a 127).
function enHexadecimal(bytes: readonly number[]): string {
  return bytes.map((byte) => (byte & 0xff).toString(16).padStart(2, '0')).join('')
}
