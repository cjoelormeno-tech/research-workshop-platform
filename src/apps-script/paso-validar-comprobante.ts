// H11: desde el panel de pagos, el asistente revisa la captura del pago que subió el
// egresado y la marca válida o no válida. Solo las cuentas de Pagos.
import type { Correo } from '../correos/correo.ts'
import { accesosDelEgresado } from '../pagos/accesos-a-canvas.ts'
import { comprobantesEnRevision } from '../pagos/comprobantes-de-pago.ts'
import { correoDeCapturaNoValida } from '../pagos/correo-de-captura-no-valida.ts'
import { correoDeLaInscripcion } from '../pagos/correo-de-la-inscripcion.ts'
import { leerMotivo } from '../pagos/motivo-no-valido.ts'
import { filaDeLaValidacion, leerValidaciones } from '../pagos/validaciones-de-pago.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import { leerPreinscripciones } from '../preinscripcion/preinscripciones.ts'
import { leerFechasDeLaConvocatoriaVigenteEl } from './calendario.ts'
import {
  abrirAccesos,
  abrirComprobantesDePago,
  abrirPreinscripciones,
  abrirValidacionesDePago,
  agregarFilaComoTexto,
  conElCandado,
  egresadoAlDia,
  esTextoCorto,
  propiedadObligatoria,
} from './compartido.ts'
import type { Propiedades } from './compartido.ts'
import { enviarCorreo, sinDirecciones } from './correo.ts'
import {
  cuentaDePagos,
  leerDocumentoDeLaSolicitud,
  MENSAJE_SOLICITUD_ILEGIBLE,
  PROPIEDAD_URL_DE_LA_APP,
  SIN_ACCESO,
} from './paso-panel-de-pagos.ts'
import { PREFIJO_DE_LA_CAPTURA } from './paso-comprobante-de-pago.ts'
import { abrirCarpetaPrivada, TIPOS_MIME } from './paso-subir-documentos.ts'

// Los ID de Drive miden hoy entre 33 y 44 caracteres: con margen.
const LONGITUD_MAXIMA_DEL_ID_DE_DRIVE = 100
const MENSAJE_SIN_CAPTURA_EN_REVISION =
  'Ese egresado ya no tiene una captura en revisión. Vuelve a cargar la página.'
const MENSAJE_YA_REVISADA =
  'Otro asistente ya revisó esta captura, o el egresado subió otra. Vuelve a cargar la página.'
const MENSAJE_CORREO_SIN_ENVIAR =
  'No pudimos enviar el correo al egresado. Inténtalo de nuevo en unos minutos.'
const MENSAJE_NO_ES_UNA_IMAGEN =
  'Ese archivo no es una imagen PNG o JPG y no se puede mostrar. Avisa al equipo técnico.'
const MENSAJE_FALLO_AL_MARCAR =
  'Algo falló en el sistema y no marcamos la captura. Inténtalo de nuevo en unos minutos y, ' +
  'si se repite, avisa al equipo técnico.'
// Joel (20/12, pregunta 49): todo T3 lleva el usuario y la contraseña de Canvas.
const MENSAJE_SIN_ACCESOS_A_CANVAS =
  'Todavía no están sus accesos a Canvas en la pestaña "Accesos". Márcalo válido cuando ' +
  'estén: así su correo los lleva.'
const MENSAJE_NO_ES_UNA_CAPTURA =
  'Ese archivo no es una captura de pago y no se puede mostrar. Avisa al equipo técnico.'

type VistaDelComprobante =
  | { readonly visto: false; readonly mensaje: string }
  // La captura en base64, con su tipo: la página la muestra como imagen.
  | { readonly visto: true; readonly tipo: string; readonly contenido: string }

type RespuestaDeLaMarca = { readonly marcado: boolean; readonly mensaje: string }

// Válido: el egresado queda inscrito y recibe el T3.
export function marcarComprobanteValido(datos: unknown): RespuestaDeLaMarca {
  return sinErroresAlMarcar(() => marcarValido(datos))
}

// No válido: el egresado recibe el motivo y sube otra captura (B4).
export function marcarComprobanteNoValido(datos: unknown): RespuestaDeLaMarca {
  return sinErroresAlMarcar(() => marcarNoValido(datos))
}

// Si falta configurar algo (una propiedad, una pestaña, la convocatoria) o Google falla, el
// asistente recibe un mensaje claro en lugar de "revisa tu conexión".
function sinErroresAlMarcar(marcar: () => RespuestaDeLaMarca): RespuestaDeLaMarca {
  try {
    return marcar()
  } catch (error) {
    // Al registro va solo el error técnico, nunca el documento ni el egresado.
    console.error('No se pudo marcar una captura de pago.', String(error))
    return { marcado: false, mensaje: MENSAJE_FALLO_AL_MARCAR }
  }
}

function marcarValido(datos: unknown): RespuestaDeLaMarca {
  const propiedades = PropertiesService.getScriptProperties()
  const cuenta = cuentaDePagos(propiedades)
  if (cuenta === null) return { marcado: false, mensaje: SIN_ACCESO.mensaje }
  const solicitud = leerSolicitudDeRevision(datos)
  if (solicitud === null) return { marcado: false, mensaje: MENSAJE_SOLICITUD_ILEGIBLE }
  const { egresado, fechas } = datosDelCorreo(propiedades, solicitud.documento)
  const accesos = accesosDelEgresado(abrirAccesos(propiedades), solicitud.documento)
  if (!accesos) return { marcado: false, mensaje: MENSAJE_SIN_ACCESOS_A_CANVAS }
  return revisarConElCandado(propiedades, {
    ...solicitud,
    cuenta,
    esValido: true,
    motivo: '',
    correo: correoDeLaInscripcion(egresado, fechas, accesos),
    cualCorreo: 'el correo de la inscripción',
    mensaje: 'El pago quedó validado: el egresado ya está inscrito.',
  })
}

function marcarNoValido(datos: unknown): RespuestaDeLaMarca {
  const propiedades = PropertiesService.getScriptProperties()
  const cuenta = cuentaDePagos(propiedades)
  if (cuenta === null) return { marcado: false, mensaje: SIN_ACCESO.mensaje }
  const solicitud = leerSolicitudDeRevision(datos)
  if (solicitud === null) return { marcado: false, mensaje: MENSAJE_SOLICITUD_ILEGIBLE }
  const { motivo: motivoElegido, detalle } = datos as Record<string, unknown>
  const motivo = leerMotivo(motivoElegido, detalle)
  if (motivo === null) return { marcado: false, mensaje: MENSAJE_SOLICITUD_ILEGIBLE }
  if ('mensaje' in motivo) return { marcado: false, mensaje: motivo.mensaje }
  const { egresado, fechas } = datosDelCorreo(propiedades, solicitud.documento)
  const urlDeLaApp = propiedadObligatoria(propiedades, PROPIEDAD_URL_DE_LA_APP)
  return revisarConElCandado(propiedades, {
    ...solicitud,
    cuenta,
    esValido: false,
    motivo: motivo.enLaHoja,
    correo: correoDeCapturaNoValida(egresado, fechas, motivo.enElCorreo, urlDeLaApp),
    cualCorreo: 'el correo de captura no válida',
    mensaje: 'Le avisamos al egresado para que suba otra captura.',
  })
}

// Joel (19/12, P38): Pagos puede revisar el 04/02 o después, cuando la convocatoria ya
// cerró: los correos llevan las fechas de la convocatoria en que se preinscribió.
function datosDelCorreo(propiedades: Propiedades, documento: string) {
  const egresado = egresadoAlDia(propiedades, documento)
  const preinscripcion = leerPreinscripciones(abrirPreinscripciones(propiedades)).find(
    (candidata) => candidata.documento === documento,
  )
  if (!preinscripcion) throw new Error('El egresado de la captura no tiene una preinscripción.')
  const fechas = leerFechasDeLaConvocatoriaVigenteEl(preinscripcion.fecha)
  if (!fechas) throw new Error('No hay una convocatoria en BD_Calendario para esa preinscripción.')
  return { egresado, fechas }
}

type Revision = {
  readonly documento: string
  // La captura que vio el asistente.
  readonly idDelArchivo: string
  readonly cuenta: string
  readonly esValido: boolean
  readonly motivo: string
  // El correo al egresado, y cuál es, para el registro (sin datos personales).
  readonly correo: Correo
  readonly cualCorreo: string
  // La respuesta al asistente cuando queda anotada.
  readonly mensaje: string
}

// Los dos asistentes ven la misma lista: de la lectura a la fila, de a una revisión.
function revisarConElCandado(propiedades: Propiedades, revision: Revision): RespuestaDeLaMarca {
  const comprobantes = abrirComprobantesDePago(propiedades)
  const validaciones = abrirValidacionesDePago(propiedades)
  return conElCandado(() => anotarLaRevision(comprobantes, validaciones, revision))
}

// Con el candado puesto: revisa que la captura siga en revisión, avisa al egresado y anota
// la revisión.
function anotarLaRevision(
  comprobantes: GoogleAppsScript.Spreadsheet.Sheet,
  validaciones: GoogleAppsScript.Spreadsheet.Sheet,
  revision: Revision,
): RespuestaDeLaMarca {
  const { revisadas } = leerValidaciones(validaciones)
  const enRevision = comprobantesEnRevision(comprobantes, revisadas).get(revision.documento)
  // Otro asistente ya la revisó, o el egresado subió otra que el asistente no vio.
  if (enRevision?.idDelArchivo !== revision.idDelArchivo) {
    return { marcado: false, mensaje: MENSAJE_YA_REVISADA }
  }
  // "Revisada" quiere decir que el egresado recibió el correo: sale antes de anotarla.
  try {
    enviarCorreo(revision.correo)
  } catch (error) {
    console.error(`No se pudo enviar ${revision.cualCorreo}.`, sinDirecciones(String(error)))
    return { marcado: false, mensaje: MENSAJE_CORREO_SIN_ENVIAR }
  }
  const [titulos = []] = validaciones.getDataRange().getValues()
  const { documento, idDelArchivo, esValido, motivo, cuenta } = revision
  agregarFilaComoTexto(
    validaciones,
    filaDeLaValidacion(titulos, { documento, idDelArchivo, esValido, motivo, fecha: new Date(), cuenta }),
  )
  return { marcado: true, mensaje: revision.mensaje }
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
  const { revisadas } = leerValidaciones(abrirValidacionesDePago(propiedades))
  const comprobante = comprobantesEnRevision(abrirComprobantesDePago(propiedades), revisadas).get(
    documento,
  )
  // Otro asistente pudo revisarla mientras tanto.
  if (comprobante === undefined) return { visto: false, mensaje: MENSAJE_SIN_CAPTURA_EN_REVISION }
  const archivo = DriveApp.getFileById(comprobante.idDelArchivo)
  // La carpeta privada también guarda los DNI y las firmas (revisión de seguridad): solo se
  // entrega lo que guardó la subida de capturas, en esa carpeta.
  const esCaptura =
    archivo.getName().startsWith(PREFIJO_DE_LA_CAPTURA) &&
    estaEnLaCarpeta(archivo, abrirCarpetaPrivada(propiedades).getId())
  if (!esCaptura) {
    console.error('La fila de "Comprobantes de pago" apunta a un archivo que no es una captura de pago.')
    return { visto: false, mensaje: MENSAJE_NO_ES_UNA_CAPTURA }
  }
  const bytes = archivo.getBlob().getBytes()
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

function estaEnLaCarpeta(archivo: GoogleAppsScript.Drive.File, idDeLaCarpeta: string): boolean {
  const carpetas = archivo.getParents()
  while (carpetas.hasNext()) {
    if (carpetas.next().getId() === idDeLaCarpeta) return true
  }
  return false
}
