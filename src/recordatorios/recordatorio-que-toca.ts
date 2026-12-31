// Qué recordatorio de pago le toca esta mañana a un egresado que tiene su recibo y aún no
// paga (H12 y H14).
import { diasEntre } from '../calendario/dias-de-lima.ts'
import { tocaElPrimerRecordatorio } from './primer-recordatorio.ts'
import type { FechasDelEgresado } from './primer-recordatorio.ts'

// T2.1 es el de los 3 días (H12); T2.2, el de la víspera del cierre, y T2.3, el del último
// día (H14).
export type Recordatorio = 'T2.1' | 'T2.2' | 'T2.3'

export type PagoPendiente = FechasDelEgresado & {
  // Pagos no pudo validar su última captura, y no subió otra.
  readonly tieneCapturaNoValida: boolean
}

export function recordatorioQueToca(
  pagoPendiente: PagoPendiente,
  ahora: Date,
): Recordatorio | undefined {
  const diasParaElCierre = diasEntre(ahora, pagoPendiente.cierreDeInscripciones)
  if (diasParaElCierre === 1) return 'T2.2'
  if (diasParaElCierre === 0) return 'T2.3'
  // No necesita T2.1: ya recibió el correo B4, con el motivo (H11).
  if (pagoPendiente.tieneCapturaNoValida) return undefined
  return tocaElPrimerRecordatorio(pagoPendiente, ahora) ? 'T2.1' : undefined
}
