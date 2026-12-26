// Cuentas con los días y las horas de Lima, para lo que sale cada mañana (H12 y H13).
import { diaEnLaZona } from './fecha-en-palabras.ts'

export const ZONA_HORARIA_DE_LIMA = 'America/Lima'
const UN_DIA_MS = 24 * 60 * 60 * 1000

// Del lunes al jueves hay 3 días, sin importar la hora de cada uno.
export function diasEntre(desde: Date, hasta: Date): number {
  return numeroDeDia(hasta) - numeroDeDia(desde)
}

export function esElMismoDia(una: Date, otra: Date): boolean {
  return diasEntre(una, otra) === 0
}

// "25/12": para los días que se repiten cada año.
export function diaYMes(fecha: Date): string {
  const { mes, dia } = diaEnLaZona(fecha, ZONA_HORARIA_DE_LIMA)
  return `${dia}/${mes}`
}

// La hora en Lima, de 0 a 23.
export function horaDeLima(fecha: Date): number {
  const hora = { timeZone: ZONA_HORARIA_DE_LIMA, hour: 'numeric', hourCycle: 'h23' } as const
  return Number(new Intl.DateTimeFormat('en-US', hora).format(fecha))
}

// Los días desde el 1/1/1970, contados por la fecha que se ve en Lima.
function numeroDeDia(fecha: Date): number {
  const { anio, mes, dia } = diaEnLaZona(fecha, ZONA_HORARIA_DE_LIMA)
  return Date.UTC(anio, mes - 1, dia) / UN_DIA_MS
}
