// Cuándo toca el primer recordatorio de pago (T2.1, H12).
import { diasEntre, diaYMes } from '../calendario/dias-de-lima.ts'

export type FechasDelEgresado = {
  readonly preinscritoEl: Date
  // La emisión de su recibo vigente.
  readonly reciboEl: Date
  // El cierre de la convocatoria en que se preinscribió.
  readonly cierreDeInscripciones: Date
}

const DIAS_DE_ESPERA = 3
// Joel (19/12, P34): Navidad y Año Nuevo. El recordatorio pasa al día siguiente.
const DIAS_SIN_RECORDATORIOS: readonly string[] = ['25/12', '1/1']

// Desde el tercer día, y no solo ese día: si una mañana no se pudo enviar, toca la siguiente.
export function tocaElPrimerRecordatorio(
  { preinscritoEl, reciboEl, cierreDeInscripciones }: FechasDelEgresado,
  ahora: Date,
): boolean {
  // El día antes del cierre sale T2.2 (H14).
  if (diasEntre(ahora, cierreDeInscripciones) <= 1) return false
  if (DIAS_SIN_RECORDATORIOS.includes(diaYMes(ahora))) return false
  // Joel (19/12, P33): sin recibo al tercer día, los 3 días se cuentan desde que lo recibe.
  const elReciboTardo = diasEntre(preinscritoEl, reciboEl) >= DIAS_DE_ESPERA
  const desde = elReciboTardo ? reciboEl : preinscritoEl
  return diasEntre(desde, ahora) >= DIAS_DE_ESPERA
}
