// Lee BD_Egresados. Recibe la hoja de Google Sheets (en las pruebas, un doble
// en memoria) y devuelve los egresados como los usa el ingreso.
import { columnaConTitulo, documentoDeLaCelda } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'
import { FORMATO_DE_FECHA } from './reconocer-egresado.ts'
import type { Egresado } from './reconocer-egresado.ts'

const NOMBRE_DE_LA_HOJA = 'BD_Egresados'

// Títulos reales de BD_Egresados (11/12/2026). El número de documento (DNI, carné
// de extranjería o pasaporte) está en la columna "ID".
const TITULOS = {
  documento: 'ID',
  fechaNacimiento: 'Fecha de nacimiento',
  nombres: 'Nombres',
  programa: 'Programa',
  apellidoPaterno: 'Apellido Paterno',
  apellidoMaterno: 'Apellido Materno',
  celular: 'Teléfono',
  correoPersonal: 'Correo personal',
} as const

// avisar recibe un mensaje técnico, sin datos personales, para el registro.
export function leerEgresados(hoja: Hoja, avisar: (mensaje: string) => void = () => {}): Egresado[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const documento = columnaConTitulo(titulos, TITULOS.documento, NOMBRE_DE_LA_HOJA)
  const fechaNacimiento = columnaConTitulo(titulos, TITULOS.fechaNacimiento, NOMBRE_DE_LA_HOJA)
  const nombres = columnaConTitulo(titulos, TITULOS.nombres, NOMBRE_DE_LA_HOJA)
  const programa = columnaConTitulo(titulos, TITULOS.programa, NOMBRE_DE_LA_HOJA)
  const apellidoPaterno = columnaConTitulo(titulos, TITULOS.apellidoPaterno, NOMBRE_DE_LA_HOJA)
  const apellidoMaterno = columnaConTitulo(titulos, TITULOS.apellidoMaterno, NOMBRE_DE_LA_HOJA)
  const celular = columnaConTitulo(titulos, TITULOS.celular, NOMBRE_DE_LA_HOJA)
  const correoPersonal = columnaConTitulo(titulos, TITULOS.correoPersonal, NOMBRE_DE_LA_HOJA)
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
    const fecha = fechaDeLaCelda(fila[fechaNacimiento], fechaComoEnLaHoja)
    if (fecha === null) return []
    return [
      {
        documento: documentoDeLaCelda(fila[documento]),
        fechaNacimiento: fecha,
        nombres: String(fila[nombres]),
        programa: String(fila[programa]),
        apellidoPaterno: String(fila[apellidoPaterno]),
        apellidoMaterno: String(fila[apellidoMaterno]),
        // El teléfono puede llegar como número desde BD_Admisión.
        celular: String(fila[celular]),
        correoPersonal: String(fila[correoPersonal]),
      },
    ]
  })
  const filasSinFecha = filas.length - egresados.length
  if (filasSinFecha > 0) avisar(avisoDeFilasSinFecha(filasSinFecha))
  return egresados
}

// TEXT(celda vacía;"dd/mm/yyyy") no da vacío: da el día cero de Sheets.
const FECHA_VACIA_CONVERTIDA_A_TEXTO = '30/12/1899'

// En la hoja real la fecha llega como texto dd/mm/aaaa: BD_Admisión la convierte
// con TEXT y BD_Egresados la trae con XLOOKUP. Una celda con formato de fecha
// llega como Date. Devuelve null si no hay fecha.
function fechaDeLaCelda(celda: unknown, fechaComoEnLaHoja: Intl.DateTimeFormat): string | null {
  if (celda instanceof Date) return fechaComoEnLaHoja.format(celda)
  if (typeof celda !== 'string' || !FORMATO_DE_FECHA.test(celda)) return null
  if (celda === FECHA_VACIA_CONVERTIDA_A_TEXTO) return null
  return celda
}

function avisoDeFilasSinFecha(cantidad: number): string {
  const [filas, quienes] =
    cantidad === 1 ? ['fila', 'esa persona no puede'] : ['filas', 'esas personas no pueden']
  return `BD_Egresados tiene ${cantidad} ${filas} sin una fecha de nacimiento válida: ${quienes} ingresar.`
}
