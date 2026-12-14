// H5: el egresado lee la declaración jurada (Anexo 3) y marca "Acepto".
import { MENSAJE_SIN_ACEPTAR, revisarAceptacion } from '../declaracion-jurada/declaracion-jurada.ts'
import type { SolicitudDeAceptacion } from '../declaracion-jurada/declaracion-jurada.ts'
import { filaDeLaDeclaracion } from '../declaracion-jurada/declaraciones-juradas.ts'
import {
  abrirPestana,
  esTextoCorto,
  exigirHoraDeLima,
  LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
} from './compartido.ts'
import {
  DECLARACION_ACEPTADA,
  documentoDeLaSesion,
  MENSAJE_SESION_VENCIDA,
  PREFIJO_DE_DECLARACION,
  SEGUNDOS_DE_SESION,
} from './sesion.ts'

const PESTANA_DECLARACIONES_JURADAS = 'Declaraciones juradas'
const MENSAJE_DECLARACION_ACEPTADA = 'Gracias. Registramos que aceptaste la declaración jurada.'
const MENSAJE_DECLARACION_NO_MOSTRADA = 'Primero confirma tus datos para ver la declaración jurada.'
const MENSAJE_ERROR_AL_ACEPTAR =
  'Tuvimos un problema al registrar tu aceptación. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.'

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

// Lo que llega del navegador puede venir manipulado: solo un código de sesión y un
// sí o un no.
function leerAceptacion(datos: unknown): SolicitudDeAceptacionConSesion | null {
  if (typeof datos !== 'object' || datos === null) return null
  const { sesion, acepto } = datos as Record<string, unknown>
  if (!esTextoCorto(sesion, LONGITUD_MAXIMA_DE_UN_DATO_DE_CONTACTO)) return null
  if (typeof acepto !== 'boolean') return null
  return { sesion, acepto }
}
