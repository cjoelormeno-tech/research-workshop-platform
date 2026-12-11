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

// Títulos provisionales: se ajustan cuando Joel comparta la fila de títulos real.
const TITULOS = {
  documento: 'Documento',
  fechaNacimiento: 'Fecha de nacimiento',
  nombres: 'Nombres',
} as const

export function leerEgresados(hoja: Hoja): Egresado[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = titulos.indexOf(TITULOS.documento)
  const fechaNacimiento = titulos.indexOf(TITULOS.fechaNacimiento)
  const nombres = titulos.indexOf(TITULOS.nombres)
  return filas.map((fila) => ({
    documento: String(fila[documento]),
    fechaNacimiento: FECHA_EN_LIMA.format(fila[fechaNacimiento] as Date),
    nombres: String(fila[nombres]),
  }))
}
