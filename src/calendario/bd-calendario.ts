// Lee BD_Calendario: una fila por convocatoria con sus cuatro fechas (Joel, 12/12).
// Recibe la hoja de Google Sheets (en las pruebas, un doble en memoria).
import { columnaConTitulo } from '../ingreso/hoja.ts'
import type { Hoja } from '../ingreso/hoja.ts'
import type { Convocatoria } from './convocatoria-vigente.ts'

const NOMBRE_DE_LA_HOJA = 'BD_Calendario'
const TITULOS: Record<keyof Convocatoria, string> = {
  inicioDeInscripciones: 'Inicio de inscripciones y pagos',
  cierreDeInscripciones: 'Cierre de inscripciones y pagos',
  anulacionDeRecibos: 'Anulación de recibos',
  inicioDelTaller: 'Inicio del taller',
}

// Una fila a la que le falta alguna fecha (vacía o escrita como texto) no es una
// convocatoria: la landing no puede mostrarla completa. avisar recibe un mensaje técnico
// para el registro, sin contar las filas que aún no tienen ninguna fecha (borradores).
export function leerConvocatorias(
  hoja: Hoja,
  avisar: (mensaje: string) => void = () => {},
): Convocatoria[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columna = (dato: keyof Convocatoria) =>
    columnaConTitulo(titulos, TITULOS[dato], NOMBRE_DE_LA_HOJA)
  const columnas = {
    inicioDeInscripciones: columna('inicioDeInscripciones'),
    cierreDeInscripciones: columna('cierreDeInscripciones'),
    anulacionDeRecibos: columna('anulacionDeRecibos'),
    inicioDelTaller: columna('inicioDelTaller'),
  }
  const tieneFechasAMedias = (fila: unknown[]) => {
    const celdas = Object.values(columnas).map((indice) => fila[indice])
    return celdas.some((celda) => celda !== '') && !celdas.every((celda) => celda instanceof Date)
  }
  const aMedias = filas.filter(tieneFechasAMedias).length
  if (aMedias > 0) avisar(avisoDeFechasAMedias(aMedias))
  return filas.flatMap((fila) => {
    const inicioDeInscripciones = fila[columnas.inicioDeInscripciones]
    const cierreDeInscripciones = fila[columnas.cierreDeInscripciones]
    const anulacionDeRecibos = fila[columnas.anulacionDeRecibos]
    const inicioDelTaller = fila[columnas.inicioDelTaller]
    if (
      !(inicioDeInscripciones instanceof Date) ||
      !(cierreDeInscripciones instanceof Date) ||
      !(anulacionDeRecibos instanceof Date) ||
      !(inicioDelTaller instanceof Date)
    ) {
      return []
    }
    return [{ inicioDeInscripciones, cierreDeInscripciones, anulacionDeRecibos, inicioDelTaller }]
  })
}

function avisoDeFechasAMedias(cantidad: number): string {
  return (
    `Filas de BD_Calendario con fechas incompletas o escritas como texto: ${cantidad}. ` +
    'La landing no las muestra; revisa que sus cuatro fechas sean fechas.'
  )
}
