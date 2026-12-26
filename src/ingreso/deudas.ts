// La pestaña Deudas de BD_Inscripciones, donde el asistente de pagos marca a quién
// encontró una deuda en SAP: a mano (H2) o desde el panel de pagos, que agrega una fila
// por marca (H9b). Recibe la hoja de Google Sheets (en las pruebas, un doble en memoria).
import { columnaConTitulo, documentoDeLaCelda, filaBajoSusTitulos } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'

const NOMBRE_DE_LA_HOJA = 'la pestaña Deudas'
const TITULOS = {
  documento: 'ID',
  deuda: 'Deuda',
  captura: 'ID de la captura',
  fecha: 'Fecha',
  cuenta: 'Cuenta',
} as const
// La celda "Deuda" tiene una lista desplegable: "con deuda" o "sin deuda".
const CON_DEUDA = 'con deuda'
const SIN_DEUDA = 'sin deuda'
const MARCAS_QUE_CUENTAN: readonly string[] = [CON_DEUDA, SIN_DEUDA]
const MARCAS_CONOCIDAS: readonly string[] = [...MARCAS_QUE_CUENTAN, '']

// avisar recibe un mensaje técnico, sin datos personales.
export function leerDocumentosConDeuda(
  hoja: Hoja,
  avisar: (mensaje: string) => void = () => {},
): Set<string> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  return new Set(filasConDeuda(titulos, filas, avisar).keys())
}

// H13: cuándo marcó Pagos a cada egresado que sigue con deuda.
export function leerFechasDeLasDeudas(
  hoja: Hoja,
  avisar: (mensaje: string) => void,
): Map<string, Date> {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const fecha = columnaConTitulo(titulos, TITULOS.fecha, NOMBRE_DE_LA_HOJA)
  return new Map(
    [...filasConDeuda(titulos, filas, avisar)].map(([documento, fila]) => [
      documento,
      new Date(fila[fecha] as Date),
    ]),
  )
}

// Por documento, la fila de su última marca, si es "con deuda". Si falta una columna,
// falla: si no, nadie quedaría marcado y las deudas se ignorarían sin aviso.
function filasConDeuda(
  titulos: readonly unknown[],
  filas: readonly unknown[][],
  avisar: (mensaje: string) => void,
): Map<string, unknown[]> {
  const documento = columnaConTitulo(titulos, TITULOS.documento, NOMBRE_DE_LA_HOJA)
  const deuda = columnaConTitulo(titulos, TITULOS.deuda, NOMBRE_DE_LA_HOJA)
  const marcas = filas.map((fila) => marcaDeLaCelda(fila[deuda]))
  const desconocidas = marcas.filter((marca) => !MARCAS_CONOCIDAS.includes(marca)).length
  if (desconocidas > 0) avisar(avisoDeMarcasDesconocidas(desconocidas))
  // H9b: el panel agrega una fila por marca, y vale la última. Una fila sin marca (o con
  // una desconocida) no cambia la anterior.
  const filaDeLaUltimaMarca = new Map(
    filas
      .filter((_, i) => MARCAS_QUE_CUENTAN.includes(marcas[i] ?? ''))
      .map((fila) => [documentoDeLaCelda(fila[documento]), fila]),
  )
  return new Map(
    [...filaDeLaUltimaMarca].filter(([, fila]) => marcaDeLaCelda(fila[deuda]) === CON_DEUDA),
  )
}

// H9b: el panel escribe todas las columnas, y la pestaña de H2 tenía solo ID y Deuda. Se
// revisan antes de guardar la captura o enviar el aviso: un título que falte no debe dejar
// un aviso enviado sin su marca.
export function exigirColumnasDelPanel(hoja: Hoja): void {
  const [titulos = []] = hoja.getDataRange().getValues()
  Object.values(TITULOS).forEach((titulo) => columnaConTitulo(titulos, titulo, NOMBRE_DE_LA_HOJA))
}

export type DeudaMarcada = {
  readonly documento: string
  readonly tieneDeuda: boolean
  // "Sin deuda" no lleva captura: queda vacío.
  readonly idDeLaCaptura: string
  readonly fecha: Date
  readonly cuenta: string
}

// H9b: la fila que agrega el panel cuando el asistente marca "con deuda" o "sin deuda":
// también dice quién y cuándo.
export function filaDeLaDeuda(titulos: readonly unknown[], deuda: DeudaMarcada): unknown[] {
  return filaBajoSusTitulos(
    titulos,
    {
      [TITULOS.documento]: deuda.documento,
      [TITULOS.deuda]: deuda.tieneDeuda ? CON_DEUDA : SIN_DEUDA,
      [TITULOS.captura]: deuda.idDeLaCaptura,
      [TITULOS.fecha]: deuda.fecha,
      [TITULOS.cuenta]: deuda.cuenta,
    },
    NOMBRE_DE_LA_HOJA,
  )
}

// Una marca escrita a mano ("Con deuda", "con deuda ") vale igual que la de la lista.
function marcaDeLaCelda(celda: unknown): string {
  return String(celda).trim().toLowerCase()
}

function avisoDeMarcasDesconocidas(cantidad: number): string {
  return (
    `Filas de la pestaña Deudas con una marca desconocida: ${cantidad}. No cuentan como deuda; ` +
    'usa "con deuda" o "sin deuda".'
  )
}
