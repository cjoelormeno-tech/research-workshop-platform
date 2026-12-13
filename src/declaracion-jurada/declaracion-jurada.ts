// La declaración jurada de participación en el taller (H5, Anexo 3 del documento del
// taller): los datos del egresado que lleva y su aceptación.
import { ocultarCelular, ocultarCorreo } from '../confirmar-datos/datos-de-contacto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { NOMBRE_DEL_PROGRAMA_DEL_PILOTO } from '../ingreso/requisitos.ts'

export type DatosDeLaDeclaracion = {
  readonly nombreCompleto: string
  readonly documento: string
  readonly maestria: string
  // Joel (13/12): la "Dirección" del Anexo 3 es la dirección de correo electrónico.
  readonly correo: string
  readonly celular: string
}

// Siempre la misma cantidad de asteriscos, para no revelar cuánto mide el documento.
const ASTERISCOS_DEL_DOCUMENTO = '*****'
const CIFRAS_VISIBLES_DEL_DOCUMENTO = 3

// El piloto es solo para la MSC: quien llega a la DJ es egresado de esa maestría,
// aunque también figure en BD_Egresados con otra. Como en "Confirma tus datos", la
// pantalla nunca muestra completos el documento, el correo ni el celular.
export function datosDeLaDeclaracion(egresado: Egresado): DatosDeLaDeclaracion {
  return {
    nombreCompleto: nombreCompleto(egresado),
    documento: ocultarDocumento(egresado.documento),
    maestria: NOMBRE_DEL_PROGRAMA_DEL_PILOTO,
    correo: ocultarCorreo(egresado.correoPersonal),
    celular: ocultarCelular(egresado.celular),
  }
}

// Sin espacios de más, aunque falte el apellido materno o la hoja traiga espacios.
function nombreCompleto(egresado: Egresado): string {
  return [egresado.nombres, egresado.apellidoPaterno, egresado.apellidoMaterno]
    .map((parte) => parte.trim())
    .filter((parte) => parte !== '')
    .join(' ')
}

export type SolicitudDeAceptacion = {
  readonly acepto: boolean
  readonly direccion: string
}

export type RevisionDeAceptacion =
  | { readonly valido: true; readonly direccion: string }
  | { readonly valido: false; readonly mensaje: string }

const MENSAJE_SIN_ACEPTAR = 'Para continuar, lee la declaración jurada y marca "Acepto".'
const MENSAJE_SIN_DIRECCION = 'Escribe tu dirección: la declaración jurada la pide.'
// Empieza con una letra o un número: así nunca con =, +, - o @, que Sheets tomaría
// como fórmula.
const COMIENZO_DE_DIRECCION = /^[\p{L}\p{N}]/u
const MENSAJE_DIRECCION_CON_SIGNO = 'Revisa tu dirección: debe empezar con una letra o un número.'

export function revisarAceptacion(solicitud: SolicitudDeAceptacion): RevisionDeAceptacion {
  if (!solicitud.acepto) return { valido: false, mensaje: MENSAJE_SIN_ACEPTAR }
  const direccion = solicitud.direccion.trim()
  if (direccion === '') return { valido: false, mensaje: MENSAJE_SIN_DIRECCION }
  if (!COMIENZO_DE_DIRECCION.test(direccion)) {
    return { valido: false, mensaje: MENSAJE_DIRECCION_CON_SIGNO }
  }
  return { valido: true, direccion }
}

// *****789: las tres últimas cifras o letras.
function ocultarDocumento(documento: string): string {
  return ASTERISCOS_DEL_DOCUMENTO + documento.slice(-CIFRAS_VISIBLES_DEL_DOCUMENTO)
}
