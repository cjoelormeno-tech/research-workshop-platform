// Lee BD_Egresados. Recibe la hoja de Google Sheets (en las pruebas, un doble
// en memoria) y devuelve los egresados como los usa el ingreso.
import { normalizarDocumento } from './reconocer-egresado.ts'
import type { Egresado } from './reconocer-egresado.ts'

export type Hoja = {
  getDataRange(): { getValues(): unknown[][] }
  getParent(): { getSpreadsheetTimeZone(): string }
}

// Títulos reales de BD_Egresados (11/12/2026). El número de documento (DNI, carné
// de extranjería o pasaporte) está en la columna "ID".
const TITULOS = {
  documento: 'ID',
  fechaNacimiento: 'Fecha de nacimiento',
  nombres: 'Nombres',
  programa: 'Programa',
} as const

// avisar recibe un mensaje técnico, sin datos personales, para el registro.
export function leerEgresados(hoja: Hoja, avisar: (mensaje: string) => void = () => {}): Egresado[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = columnaConTitulo(titulos, TITULOS.documento)
  const fechaNacimiento = columnaConTitulo(titulos, TITULOS.fechaNacimiento)
  const nombres = columnaConTitulo(titulos, TITULOS.nombres)
  const programa = columnaConTitulo(titulos, TITULOS.programa)
  // Sheets entrega cada fecha a la medianoche de la zona horaria de la hoja:
  // hay que leerla en esa misma zona para no correrla un día.
  const fechaComoEnLaHoja = new Intl.DateTimeFormat('es-PE', {
    timeZone: hoja.getParent().getSpreadsheetTimeZone(),
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  const egresados = filas.flatMap((fila) => {
    // Sin una fecha válida no se puede reconocer a nadie. Además, una celda vacía
    // convertida a fecha daría 31/12/1969, y alguien podría entrar con esa fecha.
    const fecha = fila[fechaNacimiento]
    if (!(fecha instanceof Date)) return []
    return [
      {
        documento: documentoDeLaCelda(fila[documento]),
        fechaNacimiento: fechaComoEnLaHoja.format(fecha),
        nombres: String(fila[nombres]),
        programa: String(fila[programa]),
      },
    ]
  })
  const filasSinFecha = filas.length - egresados.length
  if (filasSinFecha > 0) avisar(avisoDeFilasSinFecha(filasSinFecha))
  return egresados
}

function avisoDeFilasSinFecha(cantidad: number): string {
  const [filas, quienes] =
    cantidad === 1 ? ['fila', 'esa persona no puede'] : ['filas', 'esas personas no pueden']
  return `BD_Egresados tiene ${cantidad} ${filas} sin una fecha de nacimiento válida: ${quienes} ingresar.`
}

// nombreDeLaHoja completa la frase "A ... le falta la columna".
export function columnaConTitulo(
  titulos: readonly unknown[],
  titulo: string,
  nombreDeLaHoja = 'BD_Egresados',
): number {
  const columna = titulos.indexOf(titulo)
  if (columna === -1) {
    throw new Error(`A ${nombreDeLaHoja} le falta la columna "${titulo}". Revisa la fila de títulos.`)
  }
  return columna
}

const DIGITOS_DEL_DNI = 8

// Una columna con formato de número pierde los ceros iniciales del DNI
// (00000007 llega como 7): se reponen hasta los 8 dígitos.
export function documentoDeLaCelda(celda: unknown): string {
  if (typeof celda === 'number') return String(celda).padStart(DIGITOS_DEL_DNI, '0')
  return normalizarDocumento(String(celda))
}
