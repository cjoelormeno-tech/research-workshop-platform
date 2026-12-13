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
export function nombreCompleto(egresado: Egresado): string {
  return [egresado.nombres, egresado.apellidoPaterno, egresado.apellidoMaterno]
    .map((parte) => parte.trim())
    .filter((parte) => parte !== '')
    .join(' ')
}

export type SolicitudDeAceptacion = {
  readonly acepto: boolean
}

export type RevisionDeAceptacion =
  | { readonly valido: true }
  | { readonly valido: false; readonly mensaje: string }

export const MENSAJE_SIN_ACEPTAR = 'Para continuar, lee la declaración jurada y marca "Acepto".'

export function revisarAceptacion(solicitud: SolicitudDeAceptacion): RevisionDeAceptacion {
  if (!solicitud.acepto) return { valido: false, mensaje: MENSAJE_SIN_ACEPTAR }
  return { valido: true }
}

// *****789: las tres últimas cifras o letras.
function ocultarDocumento(documento: string): string {
  return ASTERISCOS_DEL_DOCUMENTO + documento.slice(-CIFRAS_VISIBLES_DEL_DOCUMENTO)
}
