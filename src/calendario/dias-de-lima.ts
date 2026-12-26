// La hora de Lima, en la que se cuentan los días de la inscripción.
export const ZONA_HORARIA_DE_LIMA = 'America/Lima'

// La hora en Lima, de 0 a 23.
export function horaDeLima(fecha: Date): number {
  const hora = { timeZone: ZONA_HORARIA_DE_LIMA, hour: 'numeric', hourCycle: 'h23' } as const
  return Number(new Intl.DateTimeFormat('en-US', hora).format(fecha))
}
