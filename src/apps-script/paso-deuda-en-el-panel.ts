// H9b: desde el panel de pagos, el asistente marca "con deuda" a un preinscrito, con la
// captura de SAP, y el egresado recibe el aviso. Solo las cuentas de Pagos.
import { recibosVigentes } from '../pagos/recibos.ts'
import { estaPreinscrito } from '../preinscripcion/preinscripciones.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import {
  abrirPestana,
  abrirPreinscripciones,
  esTextoCorto,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
} from './compartido.ts'
import { cuentaDePagos, SIN_ACCESO } from './paso-panel-de-pagos.ts'
import { esArchivoEnBase64 } from './paso-subir-documentos.ts'

// Joel (11/12): sin captura no se puede marcar.
const MENSAJE_SIN_CAPTURA = 'Sube la captura de la deuda en SAP.'
const MENSAJE_CAPTURA_ILEGIBLE =
  'No pudimos leer la captura. Elige el archivo otra vez e inténtalo de nuevo.'
// Joel (11/12): la deuda se revisa en SAP antes de emitir el recibo.
const MENSAJE_YA_TIENE_RECIBO = 'Ese egresado ya tiene su recibo: la deuda se marca antes de emitirlo.'

type RespuestaDeLaMarca = { readonly marcado: boolean; readonly mensaje: string }

export function marcarDeuda(datos: unknown): RespuestaDeLaMarca {
  const propiedades = PropertiesService.getScriptProperties()
  if (cuentaDePagos(propiedades) === null) return { marcado: false, mensaje: SIN_ACCESO.mensaje }
  const solicitud = leerSolicitudDeDeuda(datos)
  if (solicitud === null) return { marcado: false, mensaje: MENSAJE_CAPTURA_ILEGIBLE }
  if (solicitud.contenido === '') return { marcado: false, mensaje: MENSAJE_SIN_CAPTURA }
  const revision = revisarArchivo('capturaDeDeuda', Utilities.base64Decode(solicitud.contenido))
  if (!revision.valido) return { marcado: false, mensaje: revision.mensaje }
  const { documento } = solicitud
  if (!estaPreinscrito(abrirPreinscripciones(propiedades), documento)) {
    return { marcado: false, mensaje: 'Ese documento no tiene una preinscripción.' }
  }
  const recibos = abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, 'Recibos')
  if (recibosVigentes(recibos).has(documento)) return { marcado: false, mensaje: MENSAJE_YA_TIENE_RECIBO }
  return { marcado: false, mensaje: '' }
}

// Lo que llega del navegador puede venir manipulado, aun desde una cuenta autorizada. Sin
// captura, el contenido queda vacío.
function leerSolicitudDeDeuda(datos: unknown): { documento: string; contenido: string } | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { documento, contenido = '' } = datos as Record<string, unknown>
  if (!esTextoCorto(documento)) return null
  if (contenido !== '' && !esArchivoEnBase64(contenido)) return null
  return { documento, contenido: contenido as string }
}
