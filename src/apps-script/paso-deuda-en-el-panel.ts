// H9b: desde el panel de pagos, el asistente marca "con deuda" a un preinscrito, con la
// captura de SAP, y el egresado recibe el aviso. Solo las cuentas de Pagos.
import { exigirColumnasDelPanel, filaDeLaDeuda, leerDocumentosConDeuda } from '../ingreso/deudas.ts'
import { correoDeLaDeuda } from '../pagos/correo-de-la-deuda.ts'
import { recibosVigentes } from '../pagos/recibos.ts'
import { estaPreinscrito } from '../preinscripcion/preinscripciones.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import { leerFechasDeLaConvocatoriaVigente } from './calendario.ts'
import {
  abrirDeudas,
  abrirPreinscripciones,
  egresadoAlDia,
  ESPERA_MAXIMA_POR_EL_CANDADO_MS,
  esTextoCorto,
} from './compartido.ts'
import { enviarCorreo, sinDirecciones } from './correo.ts'
import {
  abrirRecibos,
  cuentaDePagos,
  MENSAJE_SIN_PREINSCRIPCION,
  SIN_ACCESO,
} from './paso-panel-de-pagos.ts'
import { abrirCarpetaPrivada, esArchivoEnBase64, TIPOS_MIME } from './paso-subir-documentos.ts'

// Joel (11/12): sin captura no se puede marcar.
const MENSAJE_SIN_CAPTURA = 'Sube la captura de la deuda en SAP.'
const MENSAJE_CAPTURA_ILEGIBLE =
  'No pudimos leer la captura. Elige el archivo otra vez e inténtalo de nuevo.'
// Joel (11/12): la deuda se revisa en SAP antes de emitir el recibo.
const MENSAJE_YA_TIENE_RECIBO =
  'Ese egresado ya tiene su recibo: la deuda se marca antes de emitirlo.'
const MENSAJE_OTRO_ASISTENTE_YA_MARCO =
  'Otro asistente ya marcó la deuda de este egresado. Vuelve a cargar la página: aparece ' +
  'en "Con deuda".'
const MENSAJE_SOLICITUD_ILEGIBLE = 'No pudimos leer la solicitud. Vuelve a cargar la página.'
const MENSAJE_SIN_DEUDA_MARCADA =
  'Ese egresado no tiene una deuda marcada. Vuelve a cargar la página.'
const MENSAJE_CORREO_SIN_ENVIAR =
  'No pudimos enviar el aviso al correo del egresado. Inténtalo de nuevo en unos minutos.'

type RespuestaDeLaMarca = { readonly marcado: boolean; readonly mensaje: string }

export function marcarDeuda(datos: unknown): RespuestaDeLaMarca {
  const propiedades = PropertiesService.getScriptProperties()
  const cuenta = cuentaDePagos(propiedades)
  if (cuenta === null) return { marcado: false, mensaje: SIN_ACCESO.mensaje }
  const solicitud = leerSolicitudDeDeuda(datos)
  if (solicitud === null) return { marcado: false, mensaje: MENSAJE_CAPTURA_ILEGIBLE }
  if (solicitud.contenido === '') return { marcado: false, mensaje: MENSAJE_SIN_CAPTURA }
  const bytes = Utilities.base64Decode(solicitud.contenido)
  const revision = revisarArchivo('capturaDeDeuda', bytes)
  if (!revision.valido) return { marcado: false, mensaje: revision.mensaje }
  const { formato } = revision
  const { documento } = solicitud
  if (!estaPreinscrito(abrirPreinscripciones(propiedades), documento)) {
    return { marcado: false, mensaje: MENSAJE_SIN_PREINSCRIPCION }
  }
  const egresado = egresadoAlDia(propiedades, documento)
  const fechas = leerFechasDeLaConvocatoriaVigente()
  if (!fechas) throw new Error('No hay una convocatoria vigente en BD_Calendario.')
  // En la carpeta, un nombre sin el documento ni el nombre del egresado, como el recibo.
  const nombre = `deuda-${Utilities.getUuid()}.${formato}`
  const captura = Utilities.newBlob(bytes, TIPOS_MIME[formato], nombre)
  // El egresado recibe la captura con un nombre claro.
  const adjunto = Utilities.newBlob(bytes, TIPOS_MIME[formato], `detalle-de-la-deuda.${formato}`)
  const enviarElAviso = () => enviarCorreo(correoDeLaDeuda(egresado, fechas), [adjunto])
  const recibos = abrirRecibos(propiedades)
  const deudas = abrirDeudas(propiedades)
  const carpeta = abrirCarpetaPrivada(propiedades)
  // Una marca y un recibo del mismo egresado a la vez leerían los dos "sin recibo": de la
  // lectura a la fila, de a una acción del panel.
  const candado = LockService.getScriptLock()
  candado.waitLock(ESPERA_MAXIMA_POR_EL_CANDADO_MS)
  try {
    return avisarDeLaDeuda(recibos, deudas, carpeta, { documento, cuenta, captura }, enviarElAviso)
  } finally {
    candado.releaseLock()
  }
}

// Joel (19/12, P16): si el egresado regulariza su deuda, el asistente lo marca "sin deuda"
// y vuelve a la lista de pendientes de recibo. No sale correo: el siguiente es el del recibo.
export function marcarSinDeuda(datos: unknown): RespuestaDeLaMarca {
  const propiedades = PropertiesService.getScriptProperties()
  const cuenta = cuentaDePagos(propiedades)
  if (cuenta === null) return { marcado: false, mensaje: SIN_ACCESO.mensaje }
  const documento = leerDocumentoDeLaSolicitud(datos)
  if (documento === null) return { marcado: false, mensaje: MENSAJE_SOLICITUD_ILEGIBLE }
  const deudas = abrirDeudas(propiedades)
  // Como al marcar "con deuda": de la lectura a la fila, de a una acción del panel.
  const candado = LockService.getScriptLock()
  candado.waitLock(ESPERA_MAXIMA_POR_EL_CANDADO_MS)
  try {
    if (!leerDocumentosConDeuda(deudas, (aviso) => console.warn(aviso)).has(documento)) {
      return { marcado: false, mensaje: MENSAJE_SIN_DEUDA_MARCADA }
    }
    const [titulos = []] = deudas.getDataRange().getValues()
    const marca = { documento, tieneDeuda: false, idDeLaCaptura: '', fecha: new Date(), cuenta }
    deudas.appendRow(filaDeLaDeuda(titulos, marca))
    return { marcado: true, mensaje: 'El egresado volvió a la lista de pendientes de recibo.' }
  } finally {
    candado.releaseLock()
  }
}

type DeudaPorAvisar = {
  readonly documento: string
  readonly cuenta: string
  readonly captura: GoogleAppsScript.Base.Blob
}

// Con el candado puesto: revisa que siga sin recibo, guarda la captura, avisa al egresado y
// anota la marca.
function avisarDeLaDeuda(
  recibos: GoogleAppsScript.Spreadsheet.Sheet,
  deudas: GoogleAppsScript.Spreadsheet.Sheet,
  carpeta: GoogleAppsScript.Drive.Folder,
  deuda: DeudaPorAvisar,
  enviarElAviso: () => void,
): RespuestaDeLaMarca {
  if (recibosVigentes(recibos).has(deuda.documento)) {
    return { marcado: false, mensaje: MENSAJE_YA_TIENE_RECIBO }
  }
  exigirColumnasDelPanel(deudas)
  if (leerDocumentosConDeuda(deudas, (aviso) => console.warn(aviso)).has(deuda.documento)) {
    return { marcado: false, mensaje: MENSAJE_OTRO_ASISTENTE_YA_MARCO }
  }
  const captura = carpeta.createFile(deuda.captura)
  // "Deuda avisada" quiere decir que el egresado recibió el aviso: el correo sale antes de
  // anotar la marca.
  try {
    enviarElAviso()
  } catch (error) {
    console.error('No se pudo enviar el correo de la deuda.', sinDirecciones(String(error)))
    captura.setTrashed(true)
    return { marcado: false, mensaje: MENSAJE_CORREO_SIN_ENVIAR }
  }
  const [titulos = []] = deudas.getDataRange().getValues()
  const { documento, cuenta } = deuda
  const marca = {
    documento,
    tieneDeuda: true,
    idDeLaCaptura: captura.getId(),
    fecha: new Date(),
    cuenta,
  }
  deudas.appendRow(filaDeLaDeuda(titulos, marca))
  return { marcado: true, mensaje: 'Le avisamos al egresado de su deuda.' }
}

function leerDocumentoDeLaSolicitud(datos: unknown): string | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { documento } = datos as Record<string, unknown>
  return esTextoCorto(documento) ? documento : null
}

// Lo que llega del navegador puede venir manipulado, aun desde una cuenta autorizada. Sin
// captura, el contenido queda vacío.
function leerSolicitudDeDeuda(datos: unknown): { documento: string; contenido: string } | null {
  const documento = leerDocumentoDeLaSolicitud(datos)
  if (documento === null) return null
  const { contenido = '' } = datos as Record<string, unknown>
  if (contenido !== '' && !esArchivoEnBase64(contenido)) return null
  return { documento, contenido: contenido as string }
}
