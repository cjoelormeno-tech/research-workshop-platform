// Ingreso con control de intentos: después de 5 intentos fallidos seguidos con
// el mismo documento, ese documento queda bloqueado 15 minutos, para que nadie
// pruebe fechas de nacimiento hasta acertar. Cuenta los intentos de cualquier
// documento, exista o no, para no revelar cuáles están registrados.
import { normalizarDocumento, reconocerEgresado, validarSolicitud } from './reconocer-egresado.ts'
import type { Egresado, ResultadoDeIngreso, SolicitudDeIngreso } from './reconocer-egresado.ts'

export type IntentosFallidos = {
  readonly cantidad: number
  readonly bloqueadoHasta: number | null
}

// Dónde se guardan los intentos entre una visita y otra. En Apps Script será la
// caché del script; en las pruebas, un registro en memoria.
export type RegistroDeIntentos = {
  leer(documento: string): IntentosFallidos | undefined
  guardar(documento: string, intentos: IntentosFallidos): void
}

const SIN_INTENTOS_FALLIDOS: IntentosFallidos = { cantidad: 0, bloqueadoHasta: null }
const MAXIMO_DE_INTENTOS_FALLIDOS = 5
const MINUTOS_DE_BLOQUEO = 15
const MILISEGUNDOS_POR_MINUTO = 60_000

const MENSAJE_BLOQUEO = mensajeDeBloqueo(`${MINUTOS_DE_BLOQUEO} minutos`)

function mensajeDeBloqueo(duracion: string): string {
  return (
    `Por tu seguridad, bloqueamos el ingreso con este documento durante ${duracion}. ` +
    'Vuelve a intentarlo más tarde o escríbenos por WhatsApp.'
  )
}

export function ingresar(
  solicitud: SolicitudDeIngreso,
  dependencias: {
    readonly egresados: readonly Egresado[]
    readonly intentos: RegistroDeIntentos
    readonly ahora: Date
  },
): ResultadoDeIngreso {
  const { egresados, intentos, ahora } = dependencias
  // Un dato mal escrito no prueba ninguna fecha: se corrige sin gastar intentos.
  const errorDeFormato = validarSolicitud(solicitud)
  if (errorDeFormato !== null) return { reconocido: false, mensaje: errorDeFormato }

  const documento = normalizarDocumento(solicitud.documento)
  const guardados = intentos.leer(documento) ?? SIN_INTENTOS_FALLIDOS
  if (sigueBloqueado(guardados, ahora)) return { reconocido: false, mensaje: MENSAJE_BLOQUEO }

  const resultado = reconocerEgresado(egresados, solicitud)
  intentos.guardar(
    documento,
    resultado.reconocido ? SIN_INTENTOS_FALLIDOS : sumarFallo(guardados, ahora),
  )
  return resultado
}

function sigueBloqueado(intentos: IntentosFallidos, ahora: Date): boolean {
  return intentos.bloqueadoHasta !== null && ahora.getTime() < intentos.bloqueadoHasta
}

// Si hubo un bloqueo y ya terminó, la cuenta vuelve a empezar.
function sumarFallo(intentos: IntentosFallidos, ahora: Date): IntentosFallidos {
  const fallosPrevios = intentos.bloqueadoHasta === null ? intentos.cantidad : 0
  const cantidad = fallosPrevios + 1
  if (cantidad < MAXIMO_DE_INTENTOS_FALLIDOS) return { cantidad, bloqueadoHasta: null }
  return {
    cantidad,
    bloqueadoHasta: ahora.getTime() + MINUTOS_DE_BLOQUEO * MILISEGUNDOS_POR_MINUTO,
  }
}
