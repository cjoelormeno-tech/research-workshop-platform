// Lee BD_Egresados. Recibe la hoja de Google Sheets (en las pruebas, un doble
// en memoria) y devuelve los egresados como los usa el ingreso.
import type { Egresado } from './reconocer-egresado.ts'

export type Hoja = {
  getDataRange(): { getValues(): unknown[][] }
}

const FECHA_EN_LIMA = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export function leerEgresados(hoja: Hoja): Egresado[] {
  const [, ...filas] = hoja.getDataRange().getValues()
  return filas.map(([documento, fechaNacimiento, nombres]) => ({
    documento: String(documento),
    fechaNacimiento: FECHA_EN_LIMA.format(fechaNacimiento as Date),
    nombres: String(nombres),
  }))
}
