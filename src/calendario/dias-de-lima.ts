// La hora de Lima, en la que se cuentan los días de la inscripción.
import { diaMesYAnio } from './fecha-en-palabras.ts'

export const ZONA_HORARIA_DE_LIMA = 'America/Lima'

export function esElMismoDia(una: Date, otra: Date): boolean {
  return diaMesYAnio(una, ZONA_HORARIA_DE_LIMA) === diaMesYAnio(otra, ZONA_HORARIA_DE_LIMA)
}

// La hora en Lima, de 0 a 23.
export function horaDeLima(fecha: Date): number {
  const hora = { timeZone: ZONA_HORARIA_DE_LIMA, hour: 'numeric', hourCycle: 'h23' } as const
  return Number(new Intl.DateTimeFormat('en-US', hora).format(fecha))
}
