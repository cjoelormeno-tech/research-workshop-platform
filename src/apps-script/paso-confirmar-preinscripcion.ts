// H8: el egresado con la documentación lista pide su recibo y queda preinscrito.
import { archivoVigente } from '../subir-documentos/documentos-subidos.ts'
import type { CualDocumento } from '../subir-documentos/revisar-archivo.ts'
import { abrirPestana, PROPIEDAD_ID_BD_INSCRIPCIONES } from './compartido.ts'
import { PESTANA_DOCUMENTOS_SUBIDOS } from './paso-subir-documentos.ts'
import {
  DECLARACION_ACEPTADA,
  documentoDeLaSesion,
  MENSAJE_SESION_VENCIDA,
  PREFIJO_DE_DECLARACION,
} from './sesion.ts'

const MENSAJE_DECLARACION_SIN_ACEPTAR = 'Primero acepta la declaración jurada para pedir tu recibo.'
const MENSAJE_PREINSCRIPCION_CONFIRMADA =
  'Confirmamos tu preinscripción: pronto recibirás tu recibo.'
const NOMBRES_DE_LOS_ARCHIVOS: Readonly<Record<CualDocumento, string>> = {
  documentoDeIdentidad: 'tu documento de identidad',
  firma: 'tu firma',
}

type RespuestaDePreinscripcion =
  | { readonly confirmado: true; readonly mensaje: string }
  | { readonly confirmado: false; readonly mensaje: string; readonly sesionVencida?: true }

export function confirmarPreinscripcion(datos: unknown): RespuestaDePreinscripcion {
  const { sesion } = datos as { sesion: string }
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) {
    return { confirmado: false, sesionVencida: true, mensaje: MENSAJE_SESION_VENCIDA }
  }
  // Si la caché perdió la marca, en la página la DJ ya no se ve: se vuelve al ingreso.
  if (CacheService.getScriptCache().get(PREFIJO_DE_DECLARACION + sesion) !== DECLARACION_ACEPTADA) {
    return { confirmado: false, sesionVencida: true, mensaje: MENSAJE_DECLARACION_SIN_ACEPTAR }
  }
  const documentosSubidos = abrirPestana(
    PropertiesService.getScriptProperties(),
    PROPIEDAD_ID_BD_INSCRIPCIONES,
    PESTANA_DOCUMENTOS_SUBIDOS,
  )
  const faltan = (['documentoDeIdentidad', 'firma'] as const).filter(
    (cual) => archivoVigente(documentosSubidos, documento, cual) === undefined,
  )
  if (faltan.length > 0) {
    const archivos = faltan.map((cual) => NOMBRES_DE_LOS_ARCHIVOS[cual]).join(' y ')
    return { confirmado: false, mensaje: `Antes de pedir tu recibo, sube ${archivos}.` }
  }
  return { confirmado: true, mensaje: MENSAJE_PREINSCRIPCION_CONFIRMADA }
}
