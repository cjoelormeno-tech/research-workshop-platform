// Ingreso con control de intentos: después de 5 intentos fallidos seguidos con
// el mismo documento, ese documento queda bloqueado 15 minutos, y desde el
// décimo, 6 horas, para que nadie pruebe fechas de nacimiento hasta acertar.
// Cuenta los intentos de cualquier documento, exista o no, para no revelar
// cuáles están registrados.
import {
  buscarEgresados,
  normalizarDocumento,
  reconocerEgresado,
  validarSolicitud,
} from './reconocer-egresado.ts'
import type { Egresado, ResultadoDeIngreso, SolicitudDeIngreso } from './reconocer-egresado.ts'

export type IntentosFallidos = {
  readonly cantidad: number
  readonly bloqueadoHasta: number | null
  readonly ultimoFallo: number | null
}

// Dónde se guardan los intentos entre una visita y otra. En Apps Script, las
// propiedades del script (src/apps-script/); en las pruebas, un registro en memoria.
export type RegistroDeIntentos = {
  leer(documento: string): IntentosFallidos | undefined
  guardar(documento: string, intentos: IntentosFallidos): void
}

const SIN_INTENTOS_FALLIDOS: IntentosFallidos = {
  cantidad: 0,
  bloqueadoHasta: null,
  ultimoFallo: null,
}
const MAXIMO_DE_INTENTOS_FALLIDOS = 5
const MINUTOS_DE_BLOQUEO = 15
const FALLOS_PARA_EL_BLOQUEO_LARGO = 10
const HORAS_DE_BLOQUEO_LARGO = 6
// Decisión de Joel (12/12): la cuenta de un documento se olvida 24 horas después
// de su último fallo. El bloqueo más largo (6 horas) ya terminó para entonces.
const HORAS_HASTA_OLVIDAR_LOS_INTENTOS = 24
const MILISEGUNDOS_POR_MINUTO = 60_000
const MILISEGUNDOS_POR_HORA = 60 * MILISEGUNDOS_POR_MINUTO

// Inscripciones del piloto, en hora de Lima (UTC-5 todo el año): desde el
// 21/12/2026 a las 00:00 hasta el final del 03/02/2027.
const INICIO_DE_INSCRIPCIONES = new Date('2026-12-21T00:00:00-05:00')
const CIERRE_DE_INSCRIPCIONES = new Date('2027-02-04T00:00:00-05:00')
// El piloto es solo para la MSC. Pregunta 13: confirmar con Joel cómo aparece
// escrita en la columna Programa de BD_Egresados.
const PROGRAMA_DEL_PILOTO = 'Maestría en Solución de Conflictos'
const MENSAJE_INSCRIPCIONES_CERRADAS =
  'Las inscripciones están cerradas. El periodo de inscripción va del lunes 21/12/2026 ' +
  'al miércoles 03/02/2027, hora de Lima.'

const MENSAJE_BLOQUEO = mensajeDeBloqueo(`${MINUTOS_DE_BLOQUEO} minutos`)
const MENSAJE_BLOQUEO_LARGO = mensajeDeBloqueo(`${HORAS_DE_BLOQUEO_LARGO} horas`)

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
    // Documentos (normalizados) que el asistente de pagos marcó "con deuda".
    readonly conDeuda: ReadonlySet<string>
  },
): ResultadoDeIngreso {
  const { egresados, intentos, ahora, conDeuda } = dependencias
  // Fuera de fechas no se revisa nada: no se gastan intentos ni se revela si los datos eran correctos.
  if (!estanAbiertasLasInscripciones(ahora)) {
    return { reconocido: false, mensaje: MENSAJE_INSCRIPCIONES_CERRADAS }
  }
  // Un dato mal escrito no prueba ninguna fecha: se corrige sin gastar intentos.
  const errorDeFormato = validarSolicitud(solicitud)
  if (errorDeFormato !== null) return { reconocido: false, mensaje: errorDeFormato }

  const documento = normalizarDocumento(solicitud.documento)
  const leidos = intentos.leer(documento)
  const guardados = leidos && !estaVencido(leidos, ahora) ? leidos : SIN_INTENTOS_FALLIDOS
  if (sigueBloqueado(guardados, ahora)) {
    const mensaje = esBloqueoLargo(guardados.cantidad) ? MENSAJE_BLOQUEO_LARGO : MENSAJE_BLOQUEO
    return { reconocido: false, mensaje }
  }

  // El intento se cuenta antes de mirar la fecha: si no se puede guardar (por
  // ejemplo, con el almacén lleno), nadie sabe si la fecha era correcta.
  intentos.guardar(documento, sumarFallo(guardados, ahora))
  const resultado = reconocerEgresado(egresados, solicitud)
  if (!resultado.reconocido) return resultado
  intentos.guardar(documento, SIN_INTENTOS_FALLIDOS)
  const filasDeLaPersona = buscarEgresados(egresados, solicitud)
  const [egresado] = filasDeLaPersona
  const esDelPiloto = filasDeLaPersona.some((fila) => fila.programa === PROGRAMA_DEL_PILOTO)
  if (egresado && !esDelPiloto) {
    return { reconocido: true, puedeInscribirse: false, mensaje: mensajeDeOtraMaestria(egresado) }
  }
  if (egresado && conDeuda.has(documento)) {
    return { reconocido: true, puedeInscribirse: false, mensaje: mensajeDeDeuda(egresado) }
  }
  return { ...resultado, puedeInscribirse: true }
}

function mensajeDeDeuda(egresado: Egresado): string {
  return (
    `Hola, ${egresado.nombres}. Tienes una deuda pendiente con la USMP, así que por ahora no ` +
    'puedes inscribirte. Escribe a pagos@usmpvirtual.edu.pe para conocer el concepto, la mora ' +
    'y otros detalles.'
  )
}

function mensajeDeOtraMaestria(egresado: Egresado): string {
  return (
    `Hola, ${egresado.nombres}. Por ahora, la inscripción al Taller Trabajo de Investigación ` +
    `es solo para egresados de la ${PROGRAMA_DEL_PILOTO}. Si tienes dudas, escríbenos por WhatsApp.`
  )
}

function estanAbiertasLasInscripciones(ahora: Date): boolean {
  return (
    INICIO_DE_INSCRIPCIONES.getTime() <= ahora.getTime() &&
    ahora.getTime() < CIERRE_DE_INSCRIPCIONES.getTime()
  )
}

export function estaVencido(intentos: IntentosFallidos, ahora: Date): boolean {
  // Sin la hora del último fallo (formato anterior) no se puede contar el plazo:
  // se olvida en cuanto no haya un bloqueo vigente.
  if (typeof intentos.ultimoFallo !== 'number') return !sigueBloqueado(intentos, ahora)
  return ahora.getTime() - intentos.ultimoFallo >= HORAS_HASTA_OLVIDAR_LOS_INTENTOS * MILISEGUNDOS_POR_HORA
}

function sigueBloqueado(intentos: IntentosFallidos, ahora: Date): boolean {
  return intentos.bloqueadoHasta !== null && ahora.getTime() < intentos.bloqueadoHasta
}

// La cuenta sigue después de un bloqueo y solo vuelve a cero con un ingreso
// correcto: cada 5 fallos seguidos hay un bloqueo, y desde el décimo es largo.
function sumarFallo(intentos: IntentosFallidos, ahora: Date): IntentosFallidos {
  const cantidad = intentos.cantidad + 1
  const ultimoFallo = ahora.getTime()
  if (cantidad % MAXIMO_DE_INTENTOS_FALLIDOS !== 0) {
    return { cantidad, bloqueadoHasta: null, ultimoFallo }
  }
  return { cantidad, bloqueadoHasta: ultimoFallo + duracionDelBloqueo(cantidad), ultimoFallo }
}

function esBloqueoLargo(cantidad: number): boolean {
  return cantidad >= FALLOS_PARA_EL_BLOQUEO_LARGO
}

function duracionDelBloqueo(cantidad: number): number {
  if (esBloqueoLargo(cantidad)) return HORAS_DE_BLOQUEO_LARGO * MILISEGUNDOS_POR_HORA
  return MINUTOS_DE_BLOQUEO * MILISEGUNDOS_POR_MINUTO
}
