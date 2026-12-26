// H9: el panel de pagos. Solo entran las cuentas de la propiedad CUENTAS_DE_PAGOS.
import { ZONA_HORARIA_DE_LIMA } from '../calendario/dias-de-lima.ts'
import { diaMesYAnio } from '../calendario/fecha-en-palabras.ts'
import { nombreCompleto } from '../declaracion-jurada/declaracion-jurada.ts'
import { leerDocumentosConDeuda } from '../ingreso/deudas.ts'
import { comprobantesEnRevision } from '../pagos/comprobantes-de-pago.ts'
import type { ComprobanteEnRevision } from '../pagos/comprobantes-de-pago.ts'
import { leerValidaciones } from '../pagos/validaciones-de-pago.ts'
import type { RechazoDeCaptura } from '../pagos/validaciones-de-pago.ts'
import { correoDelRecibo } from '../pagos/correo-del-recibo.ts'
import { filaDelRecibo, recibosVigentes } from '../pagos/recibos.ts'
import { EMPIEZA_CON_LETRA_O_NUMERO } from '../preinscripcion/comprobante.ts'
import type { Comprobante } from '../preinscripcion/comprobante.ts'
import { estaPreinscrito, leerPreinscripciones } from '../preinscripcion/preinscripciones.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import { leerFechasDeLaConvocatoriaVigente } from './calendario.ts'
import {
  abrirComprobantesDePago,
  abrirDatosActualizados,
  abrirDeudas,
  abrirPreinscripciones,
  abrirRecibos,
  abrirValidacionesDePago,
  agregarFilaComoTexto,
  egresadoAlDia,
  conElCandado,
  esTextoCorto,
  leerEgresadosAlDia,
  propiedadObligatoria,
} from './compartido.ts'
import type { Propiedades } from './compartido.ts'
import { enviarCorreo, sinDirecciones } from './correo.ts'
import { abrirCarpetaPrivada, esArchivoEnBase64, TIPOS_MIME } from './paso-subir-documentos.ts'

// Joel (19/12, P2): los dos asistentes entran con la cuenta de Pagos, y Joel para
// supervisar. Las cuentas van en la propiedad, separadas por comas, no en el repositorio.
const PROPIEDAD_CUENTAS_DE_PAGOS = 'CUENTAS_DE_PAGOS'
// La dirección de la app, para el botón "Subir mi comprobante" del correo del recibo.
export const PROPIEDAD_URL_DE_LA_APP = 'URL_DE_LA_APP'
// La guía de pagos de USMP Virtual (Joel, 19/12, P10): un PDF en el Drive de la cuenta dueña.
const PROPIEDAD_ID_GUIA_DE_PAGOS = 'ID_GUIA_DE_PAGOS'

export const SIN_ACCESO = { autorizado: false, mensaje: 'Sin acceso' } as const
// Decisión técnica (19/12): el número del recibo de SAP, hasta 30 caracteres.
const LONGITUD_MAXIMA_DEL_NUMERO_DE_RECIBO = 30
const MENSAJE_RECIBO_ILEGIBLE =
  'No pudimos leer el recibo. Elige el archivo otra vez e inténtalo de nuevo.'
export const MENSAJE_SIN_PREINSCRIPCION = 'Ese documento no tiene una preinscripción.'
const MENSAJE_SIN_NUMERO_DE_RECIBO = 'Escribe el número del recibo de SAP.'
const MENSAJE_NUMERO_DE_RECIBO_INVALIDO =
  'El número del recibo debe empezar con una letra o un número.'
const MENSAJE_OTRO_ASISTENTE_YA_SUBIO =
  'Otro asistente ya subió un recibo para este egresado. Vuelve a cargar la página y ' +
  'revísalo antes de subir otro.'
const MENSAJE_QUEDO_CON_DEUDA =
  'Ese egresado quedó con deuda. Vuelve a cargar la página: aparece en "Con deuda".'
const MENSAJE_CORREO_SIN_ENVIAR =
  'No pudimos enviar el recibo al correo del egresado. Inténtalo de nuevo en unos minutos.'
const MENSAJE_YA_SUBIO_SU_COMPROBANTE =
  'Ese egresado ya subió su comprobante de pago: su recibo ya no se reemplaza. Vuelve a ' +
  'cargar la página: aparece en "Comprobante en revisión".'
const MENSAJE_YA_ESTA_INSCRITO =
  'Ese egresado ya está inscrito: su recibo ya no se reemplaza. Vuelve a cargar la página: ' +
  'aparece en "Inscritos".'

type Preinscrito = {
  readonly documento: string
  readonly nombre: string
  readonly preinscritoEl: string
  readonly comprobante: Comprobante
}

type ConRecibo = Preinscrito & { readonly numeroDeRecibo: string }

// H18 (Joel, 24/12, punto 5): en "Con recibo emitido", la captura que Pagos rechazó, hasta
// que el egresado sube otra.
type ConReciboYSuRechazo = ConRecibo & { readonly rechazadoEl?: string; readonly motivoDelRechazo?: string }

// idDelArchivo: la página lo devuelve al marcar la captura, y el servidor no marca otra.
type EnRevision = ConRecibo & { readonly subidoEl: string; readonly idDelArchivo: string }

// H18 (Joel, 24/12, punto 7): la fecha en que Pagos validó su pago.
type Inscrito = ConRecibo & { readonly validadoEl: string }

type Panel =
  | typeof SIN_ACCESO
  | {
      readonly autorizado: true
      readonly pendientes: Preinscrito[]
      readonly conRecibo: ConReciboYSuRechazo[]
      // H10: los que subieron su comprobante y esperan que Pagos lo valide.
      readonly enRevision: EnRevision[]
      readonly conDeuda: Preinscrito[]
      // H11: Pagos validó su pago.
      readonly inscritos: Inscrito[]
    }

export function abrirPanelDePagos(): Panel {
  const propiedades = PropertiesService.getScriptProperties()
  if (cuentaDePagos(propiedades) === null) return SIN_ACCESO
  return { autorizado: true, ...preinscritosDelPanel(propiedades) }
}

type SolicitudDeRecibo = {
  readonly documento: string
  readonly numeroDeRecibo: string
  // El recibo en base64.
  readonly contenido: string
  // El número del recibo vigente que veía el asistente; vacío si lo veía pendiente.
  readonly reciboVigente: string
}

// El asistente sube el recibo que emitió en SAP: va a la carpeta privada con un nombre sin
// datos personales, y la pestaña Recibos lo une con el egresado.
export function subirRecibo(datos: unknown): { subido: boolean; mensaje: string } {
  const propiedades = PropertiesService.getScriptProperties()
  const cuenta = cuentaDePagos(propiedades)
  if (cuenta === null) return { subido: false, mensaje: SIN_ACCESO.mensaje }
  const solicitud = leerSolicitudDeRecibo(datos)
  if (solicitud === null) return { subido: false, mensaje: MENSAJE_RECIBO_ILEGIBLE }
  const { documento, contenido } = solicitud
  // Joel (19/12, P12): con el número, Pagos cruza después el comprobante con su recibo.
  const numeroDeRecibo = solicitud.numeroDeRecibo.trim()
  if (numeroDeRecibo === '') return { subido: false, mensaje: MENSAJE_SIN_NUMERO_DE_RECIBO }
  // Va a la hoja: lo que empieza con "=", "+", "-" o "@" la hoja lo puede tomar como fórmula.
  if (!EMPIEZA_CON_LETRA_O_NUMERO.test(numeroDeRecibo)) {
    return { subido: false, mensaje: MENSAJE_NUMERO_DE_RECIBO_INVALIDO }
  }
  if (!estaPreinscrito(abrirPreinscripciones(propiedades), documento)) {
    return { subido: false, mensaje: MENSAJE_SIN_PREINSCRIPCION }
  }
  // Lo que necesita el correo se lee antes de guardar: si falta algo, no queda un recibo
  // anotado que el egresado no recibió.
  const egresado = egresadoAlDia(propiedades, documento)
  const fechas = leerFechasDeLaConvocatoriaVigente()
  if (!fechas) throw new Error('No hay una convocatoria vigente en BD_Calendario.')
  const urlDeLaApp = propiedadObligatoria(propiedades, PROPIEDAD_URL_DE_LA_APP)
  const guiaDePagos = leerLaGuiaDePagos(propiedades)
  const bytes = Utilities.base64Decode(contenido)
  const revision = revisarArchivo('recibo', bytes)
  if (!revision.valido) return { subido: false, mensaje: revision.mensaje }
  const { formato } = revision
  // Un nombre sin el documento ni el nombre del egresado, como los archivos de H6.
  const nombre = `recibo-${Utilities.getUuid()}.${formato}`
  const archivo = Utilities.newBlob(bytes, TIPOS_MIME[formato], nombre)
  // El egresado recibe el recibo con un nombre claro, no el interno de la carpeta.
  const adjunto = Utilities.newBlob(bytes, TIPOS_MIME[formato], `recibo-de-pago.${formato}`)
  const enviarElCorreo = (reemplazaAlAnterior: boolean) =>
    enviarCorreo(correoDelRecibo(egresado, fechas, urlDeLaApp, reemplazaAlAnterior), [
      adjunto,
      ...guiaDePagos,
    ])
  const recibos = abrirRecibos(propiedades)
  const deudas = abrirDeudas(propiedades)
  const comprobantes = abrirComprobantesDePago(propiedades)
  const validaciones = abrirValidacionesDePago(propiedades)
  const carpeta = abrirCarpetaPrivada(propiedades)
  // Dos subidas a la vez leerían el mismo recibo vigente y enviarían dos correos: de la
  // lectura a la fila, de a una subida.
  const { reciboVigente } = solicitud
  const recibo = { documento, numeroDeRecibo, reciboVigente, cuenta, archivo }
  return conElCandado(() =>
    emitirRecibo(recibos, deudas, comprobantes, validaciones, carpeta, recibo, enviarElCorreo),
  )
}

type ReciboPorEmitir = {
  readonly documento: string
  readonly numeroDeRecibo: string
  readonly reciboVigente: string
  readonly cuenta: string
  readonly archivo: GoogleAppsScript.Base.Blob
}

// Con el candado puesto: guarda el recibo, se lo envía al egresado y lo anota.
function emitirRecibo(
  recibos: GoogleAppsScript.Spreadsheet.Sheet,
  deudas: GoogleAppsScript.Spreadsheet.Sheet,
  comprobantes: GoogleAppsScript.Spreadsheet.Sheet,
  validaciones: GoogleAppsScript.Spreadsheet.Sheet,
  carpeta: GoogleAppsScript.Drive.Folder,
  recibo: ReciboPorEmitir,
  enviarElCorreo: (reemplazaAlAnterior: boolean) => void,
): { subido: boolean; mensaje: string } {
  const vigente = recibosVigentes(recibos).get(recibo.documento)?.numeroDeRecibo
  // Los dos asistentes ven la misma lista: si el recibo cambió desde que se abrió el panel,
  // otro ya lo subió.
  if ((vigente ?? '') !== recibo.reciboVigente) {
    return { subido: false, mensaje: MENSAJE_OTRO_ASISTENTE_YA_SUBIO }
  }
  // H9b: la preinscripción con deuda queda detenida hasta que Pagos la marque "sin deuda".
  if (leerDocumentosConDeuda(deudas, (aviso) => console.warn(aviso)).has(recibo.documento)) {
    return { subido: false, mensaje: MENSAJE_QUEDO_CON_DEUDA }
  }
  // H11: con el pago validado, tampoco.
  const { revisadas, inscritos } = leerValidaciones(validaciones)
  if (inscritos.has(recibo.documento)) {
    return { subido: false, mensaje: MENSAJE_YA_ESTA_INSCRITO }
  }
  // H10: con el comprobante subido, el recibo ya no se reemplaza (Joel, 19/12, P13). H11:
  // tras una captura "no válida", sí (Joel, 20/12, pregunta 46).
  if (comprobantesEnRevision(comprobantes, revisadas).has(recibo.documento)) {
    return { subido: false, mensaje: MENSAJE_YA_SUBIO_SU_COMPROBANTE }
  }
  const archivo = carpeta.createFile(recibo.archivo)
  // "Recibo emitido" quiere decir que el egresado lo recibió: el correo sale antes de anotarlo.
  try {
    enviarElCorreo(vigente !== undefined)
  } catch (error) {
    console.error('No se pudo enviar el correo del recibo.', sinDirecciones(String(error)))
    archivo.setTrashed(true)
    return { subido: false, mensaje: MENSAJE_CORREO_SIN_ENVIAR }
  }
  const [titulos = []] = recibos.getDataRange().getValues()
  agregarFilaComoTexto(
    recibos,
    filaDelRecibo(titulos, {
      documento: recibo.documento,
      numeroDeRecibo: recibo.numeroDeRecibo,
      idDelArchivo: archivo.getId(),
      fecha: new Date(),
      cuenta: recibo.cuenta,
    }),
  )
  return { subido: true, mensaje: 'El recibo quedó emitido.' }
}

// La guía de pagos, o ninguna si falta la propiedad (y lo registra): la universidad la
// está diseñando, y el recibo no espera por ella.
function leerLaGuiaDePagos(propiedades: Propiedades): GoogleAppsScript.Base.Blob[] {
  const idDeLaGuia = propiedades.getProperty(PROPIEDAD_ID_GUIA_DE_PAGOS)
  if (!idDeLaGuia) {
    console.warn(
      `Falta la propiedad del script ${PROPIEDAD_ID_GUIA_DE_PAGOS}: el correo del recibo salió sin la guía de pagos.`,
    )
    return []
  }
  try {
    return [DriveApp.getFileById(idDeLaGuia).getBlob()]
  } catch (error) {
    console.error(
      `No se pudo leer la guía de pagos de la propiedad ${PROPIEDAD_ID_GUIA_DE_PAGOS}: el correo del recibo salió sin la guía.`,
      String(error),
    )
    return []
  }
}

// Lo que llega del navegador puede venir manipulado, aun desde una cuenta autorizada:
// textos de largo razonable y el recibo en base64.
function leerSolicitudDeRecibo(datos: unknown): SolicitudDeRecibo | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { documento, numeroDeRecibo, contenido, reciboVigente = '' } = datos as Record<string, unknown>
  if (!esTextoCorto(documento)) return null
  if (!esTextoCorto(numeroDeRecibo, LONGITUD_MAXIMA_DEL_NUMERO_DE_RECIBO)) return null
  if (!esArchivoEnBase64(contenido)) return null
  if (!esTextoCorto(reciboVigente, LONGITUD_MAXIMA_DEL_NUMERO_DE_RECIBO)) return null
  return { documento, numeroDeRecibo, contenido, reciboVigente }
}

export const MENSAJE_SOLICITUD_ILEGIBLE = 'No pudimos leer la solicitud. Vuelve a cargar la página.'

// El documento del egresado sobre el que actúa el panel: lo que llega del navegador puede
// venir manipulado, aun desde una cuenta autorizada.
export function leerDocumentoDeLaSolicitud(datos: unknown): string | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { documento } = datos as Record<string, unknown>
  return esTextoCorto(documento) ? documento : null
}

// La cuenta de Google con que entró la persona, o null si no está autorizada. Apps Script
// la entrega vacía si no es del mismo dominio que la cuenta dueña: vacía nunca entra,
// aunque la propiedad falte.
export function cuentaDePagos(propiedades: Propiedades): string | null {
  const cuenta = Session.getActiveUser().getEmail().trim().toLowerCase()
  if (cuenta === '') return null
  const autorizadas = (propiedades.getProperty(PROPIEDAD_CUENTAS_DE_PAGOS) ?? '')
    .split(',')
    .map((autorizada) => autorizada.trim().toLowerCase())
  return autorizadas.includes(cuenta) ? cuenta : null
}

// Los preinscritos, del más antiguo al más reciente: los que esperan su recibo, los que ya
// lo tienen, con el número del vigente (Joel, 19/12, P13: se puede reemplazar), y los que
// quedaron con deuda antes del recibo (H9b).
function preinscritosDelPanel(propiedades: Propiedades) {
  const vigentes = recibosVigentes(abrirRecibos(propiedades))
  // H9b: quien quedó con deuda no espera su recibo hasta que Pagos lo marque "sin deuda".
  const conDeuda = leerDocumentosConDeuda(
    abrirDeudas(propiedades),
    (aviso) => console.warn(aviso),
  )
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const preinscritos: Preinscrito[] = leerPreinscripciones(abrirPreinscripciones(propiedades))
    .sort((una, otra) => una.fecha.getTime() - otra.fecha.getTime())
    .map((preinscripcion) => {
      const egresado = egresados.find((candidato) => candidato.documento === preinscripcion.documento)
      return {
        documento: preinscripcion.documento,
        nombre: egresado ? nombreCompleto(egresado) : '',
        preinscritoEl: diaMesYAnio(preinscripcion.fecha, ZONA_HORARIA_DE_LIMA),
        comprobante: preinscripcion.comprobante,
      }
    })
  const sinRecibo = preinscritos.filter((preinscrito) => !vigentes.has(preinscrito.documento))
  const todosConRecibo = preinscritos.flatMap((preinscrito): ConRecibo[] => {
    const numeroDeRecibo = vigentes.get(preinscrito.documento)?.numeroDeRecibo
    return numeroDeRecibo === undefined ? [] : [{ ...preinscrito, numeroDeRecibo }]
  })
  // H11: lo que Pagos ya revisó sale de "en revisión"; con "válido", el egresado queda inscrito.
  const { revisadas, inscritos, rechazos } = leerValidaciones(abrirValidacionesDePago(propiedades))
  // H10: con el comprobante subido, el recibo ya no se reemplaza (Joel, 19/12, P13).
  const enRevision = comprobantesEnRevision(abrirComprobantesDePago(propiedades), revisadas)
  const sinRevision = todosConRecibo.filter((preinscrito) => !enRevision.has(preinscrito.documento))
  return {
    pendientes: sinRecibo.filter((preinscrito) => !conDeuda.has(preinscrito.documento)),
    conRecibo: sinRevision
      .filter((preinscrito) => !inscritos.has(preinscrito.documento))
      .map((preinscrito) => conSuRechazo(preinscrito, rechazos)),
    enRevision: porFechaDeSubida(todosConRecibo, enRevision),
    conDeuda: sinRecibo.filter((preinscrito) => conDeuda.has(preinscrito.documento)),
    inscritos: sinRevision.flatMap((preinscrito) => conLaFechaDeValidacion(preinscrito, inscritos)),
  }
}

// H18: con la captura rechazada, la fecha y el motivo, hasta que el egresado suba otra.
function conSuRechazo(
  preinscrito: ConRecibo,
  rechazos: ReadonlyMap<string, RechazoDeCaptura>,
): ConReciboYSuRechazo {
  const rechazo = rechazos.get(preinscrito.documento)
  if (rechazo === undefined) return preinscrito
  return {
    ...preinscrito,
    rechazadoEl: fechaDeLaRevision(rechazo.fecha),
    motivoDelRechazo: rechazo.motivo,
  }
}

// H18: el inscrito con la fecha en que se validó su pago; vacío si no está inscrito.
function conLaFechaDeValidacion(preinscrito: ConRecibo, inscritos: ReadonlyMap<string, Date>): Inscrito[] {
  const validadoEn = inscritos.get(preinscrito.documento)
  if (validadoEn === undefined) return []
  return [{ ...preinscrito, validadoEl: fechaDeLaRevision(validadoEn) }]
}

// Una celda "Fecha" de "Validaciones de pago" vacía o con texto queda vacía en el panel,
// en lugar de dejarlo sin abrir para todos los asistentes.
function fechaDeLaRevision(fecha: Date): string {
  return Number.isNaN(fecha.getTime()) ? '' : diaMesYAnio(fecha, ZONA_HORARIA_DE_LIMA)
}

// H11: Pagos revisa las capturas en el orden en que llegaron, la más antigua primero.
function porFechaDeSubida(
  conRecibo: readonly ConRecibo[],
  comprobantes: ReadonlyMap<string, ComprobanteEnRevision>,
): EnRevision[] {
  return conRecibo
    .flatMap((preinscrito) => {
      const comprobante = comprobantes.get(preinscrito.documento)
      return comprobante === undefined ? [] : [{ preinscrito, comprobante }]
    })
    .sort((una, otra) => una.comprobante.fecha.getTime() - otra.comprobante.fecha.getTime())
    .map(({ preinscrito, comprobante }) => ({
      ...preinscrito,
      subidoEl: diaMesYAnio(comprobante.fecha, ZONA_HORARIA_DE_LIMA),
      idDelArchivo: comprobante.idDelArchivo,
    }))
}
