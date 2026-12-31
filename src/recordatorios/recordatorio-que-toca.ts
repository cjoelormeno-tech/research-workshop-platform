// Qué recordatorio de pago le toca a un egresado esta mañana (H12 y H14).
import { diasEntre } from '../calendario/dias-de-lima.ts'
import { tocaElPrimerRecordatorio } from './primer-recordatorio.ts'
import type { FechasDelEgresado } from './primer-recordatorio.ts'

// T2.1 es el de los 3 días (H12); T2.2, el de la víspera del cierre (H14).
export type Recordatorio = 'T2.1' | 'T2.2'

export function recordatorioQueToca(
  fechas: FechasDelEgresado,
  ahora: Date,
): Recordatorio | undefined {
  if (diasEntre(ahora, fechas.cierreDeInscripciones) === 1) return 'T2.2'
  return tocaElPrimerRecordatorio(fechas, ahora) ? 'T2.1' : undefined
}
