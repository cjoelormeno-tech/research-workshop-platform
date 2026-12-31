// Requisitos del piloto (H2): inscribirse dentro del periodo de inscripción, ser
// egresado de la Maestría en Solución de Conflictos (MSC) y no tener deudas con
// la USMP.
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import type { Convocatoria } from '../calendario/convocatoria-vigente.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from './reconocer-egresado.ts'

// El piloto es solo para la MSC. Así aparece en la columna Programa de
// BD_Egresados (Joel, 12/12); al egresado se le muestra con su nombre corto.
const PROGRAMA_DEL_PILOTO = 'MAESTRÍA EN SOLUCIÓN DE CONFLICTOS (A DISTANCIA)'
export const NOMBRE_DEL_PROGRAMA_DEL_PILOTO = 'Maestría en Solución de Conflictos'

// Lo mismo que dice la landing entre convocatorias (Joel, 19/12, P42).
const MENSAJE_SIN_CONVOCATORIA =
  'Las inscripciones están cerradas. Pronto anunciaremos las nuevas fechas.'

// Las convocatorias de BD_Calendario, con la zona horaria de la hoja.
export type Calendario = {
  readonly convocatorias: readonly Convocatoria[]
  readonly zonaHoraria: string
}

// Devuelve el mensaje de "inscripciones cerradas", o null si están abiertas según
// BD_Calendario (H21). abrirAntesParaPruebas solo se usa en la copia de prueba, para una
// demostración con datos ficticios antes de que abra la convocatoria.
export function avisoDeInscripcionesCerradas(
  { convocatorias, zonaHoraria }: Calendario,
  ahora: Date,
  abrirAntesParaPruebas = false,
): string | null {
  const convocatoria = convocatoriaVigente(convocatorias, ahora)
  if (!convocatoria) return MENSAJE_SIN_CONVOCATORIA
  if (abrirAntesParaPruebas || convocatoria.inicioDeInscripciones <= ahora) return null
  const fechas = convocatoriaEnPalabras(convocatoria, zonaHoraria)
  return (
    'Las inscripciones están cerradas. El periodo de inscripción va del ' +
    `${fechas.inicioDeInscripciones} al ${fechas.cierreDeInscripciones}, hora de Lima.`
  )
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
