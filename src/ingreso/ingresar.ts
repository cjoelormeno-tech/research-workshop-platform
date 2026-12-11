// Ingreso con control de intentos: después de 5 intentos fallidos seguidos con
// el mismo documento, ese documento queda bloqueado 15 minutos, para que nadie
// pruebe fechas de nacimiento hasta acertar. Cuenta los intentos de cualquier
// documento, exista o no, para no revelar cuáles están registrados.
import { normalizarDocumento, reconocerEgresado } from './reconocer-egresado.ts'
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

const MENSAJE_BLOQUEO =
  'Por tu seguridad, bloqueamos el ingreso con este documento durante 15 minutos. ' +
  'Vuelve a intentarlo más tarde o escríbenos por WhatsApp.'

export function ingresar(
  solicitud: SolicitudDeIngreso,
  dependencias: {
    readonly egresados: readonly Egresado[]
    readonly intentos: RegistroDeIntentos
    readonly ahora: Date
  },
): ResultadoDeIngreso {
  const { egresados, intentos, ahora } = dependencias
  const documento = normalizarDocumento(solicitud.documento)
  const guardados = intentos.leer(documento) ?? SIN_INTENTOS_FALLIDOS
  if (guardados.bloqueadoHasta !== null && ahora.getTime() < guardados.bloqueadoHasta) {
    return { reconocido: false, mensaje: MENSAJE_BLOQUEO }
  }
  // Si hubo un bloqueo y ya terminó, la cuenta vuelve a empezar.
  const previos = guardados.bloqueadoHasta === null ? guardados : SIN_INTENTOS_FALLIDOS

  const resultado = reconocerEgresado(egresados, solicitud)
  if (resultado.reconocido) {
    intentos.guardar(documento, SIN_INTENTOS_FALLIDOS)
    return resultado
  }
  const cantidad = previos.cantidad + 1
  const bloqueadoHasta =
    cantidad >= MAXIMO_DE_INTENTOS_FALLIDOS
      ? ahora.getTime() + MINUTOS_DE_BLOQUEO * MILISEGUNDOS_POR_MINUTO
      : null
  intentos.guardar(documento, { cantidad, bloqueadoHasta })
  return resultado
}
