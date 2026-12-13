// Requisitos del piloto (H2): inscribirse dentro del periodo de inscripción, ser
// egresado de la Maestría en Solución de Conflictos (MSC) y no tener deudas con
// la USMP.
import type { Egresado } from './reconocer-egresado.ts'

// Inscripciones del piloto, en hora de Lima (UTC-5 todo el año): desde el
// 21/12/2026 a las 00:00 hasta el final del 03/02/2027.
const INICIO_DE_INSCRIPCIONES = new Date('2026-12-21T00:00:00-05:00')
const CIERRE_DE_INSCRIPCIONES = new Date('2027-02-04T00:00:00-05:00')
// El piloto es solo para la MSC. Así aparece en la columna Programa de
// BD_Egresados (Joel, 12/12); al egresado se le muestra con su nombre corto.
const PROGRAMA_DEL_PILOTO = 'MAESTRÍA EN SOLUCIÓN DE CONFLICTOS (A DISTANCIA)'
export const NOMBRE_DEL_PROGRAMA_DEL_PILOTO = 'Maestría en Solución de Conflictos'

export const MENSAJE_INSCRIPCIONES_CERRADAS =
  'Las inscripciones están cerradas. El periodo de inscripción va del lunes 21/12/2026 ' +
  'al miércoles 03/02/2027, hora de Lima.'

// abrirAntesParaPruebas solo se usa en la copia de prueba, para la demostración
// con datos ficticios antes del 21/12. Nunca abre después del cierre.
export function estanAbiertasLasInscripciones(ahora: Date, abrirAntesParaPruebas = false): boolean {
  const yaAbrieron = abrirAntesParaPruebas || INICIO_DE_INSCRIPCIONES.getTime() <= ahora.getTime()
  return yaAbrieron && ahora.getTime() < CIERRE_DE_INSCRIPCIONES.getTime()
}

// Devuelve el mensaje que explica por qué la persona no puede inscribirse, o null
// si puede. Recibe todas sus filas de BD_Egresados: quien egresó de dos maestrías
// figura dos veces, y basta con que una sea de la MSC.
export function motivoParaNoInscribirse(
  filasDeLaPersona: readonly [Egresado, ...Egresado[]],
  tieneDeuda: boolean,
): string | null {
  const [egresado] = filasDeLaPersona
  const esDelPiloto = filasDeLaPersona.some((fila) => fila.programa === PROGRAMA_DEL_PILOTO)
  if (!esDelPiloto) return mensajeDeOtraMaestria(egresado)
  if (tieneDeuda) return mensajeDeDeuda(egresado)
  return null
}

function mensajeDeOtraMaestria(egresado: Egresado): string {
  return (
    `Hola, ${egresado.nombres}. Por ahora, la inscripción al Taller Trabajo de Investigación ` +
    `es solo para egresados de la ${NOMBRE_DEL_PROGRAMA_DEL_PILOTO}. ` +
    'Si tienes dudas, escríbenos por WhatsApp.'
  )
}

function mensajeDeDeuda(egresado: Egresado): string {
  return (
    `Hola, ${egresado.nombres}. Tienes una deuda pendiente con la USMP, así que por ahora no ` +
    'puedes inscribirte. Escribe a pagos@usmpvirtual.edu.pe para conocer el concepto, la mora ' +
    'y otros detalles.'
  )
}
