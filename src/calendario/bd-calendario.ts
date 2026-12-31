// Lee BD_Calendario: una fila por convocatoria con sus cuatro fechas (Joel, 12/12).
// Recibe la hoja de Google Sheets (en las pruebas, un doble en memoria).
import { columnaConTitulo } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'
import type { Convocatoria } from './convocatoria-vigente.ts'

const NOMBRE_DE_LA_HOJA = 'BD_Calendario'
const TITULOS: Record<keyof Convocatoria, string> = {
  inicioDeInscripciones: 'Inicio de inscripciones y pagos',
  cierreDeInscripciones: 'Cierre de inscripciones y pagos',
  anulacionDeRecibos: 'Anulación de recibos',
  inicioDelTaller: 'Inicio del taller',
}

// Lo que hay en las cuatro columnas de una fila: puede faltar una fecha o ser un texto.
export type FilaDelCalendario = Record<keyof Convocatoria, unknown>

// Una fila a la que le falta alguna fecha (vacía o escrita como texto) no es una
// convocatoria: la landing no puede mostrarla completa ni la app abrir con ella. avisar
// recibe un mensaje técnico para el registro, sin contar las filas que aún no tienen ninguna
// fecha (borradores).
export function leerCalendario(
  hoja: Hoja,
  avisar: (mensaje: string) => void = () => {},
): { convocatorias: Convocatoria[]; filasAMedias: FilaDelCalendario[] } {
  const filas = leerFilas(hoja)
  const filasAMedias = filas.filter(tieneFechasAMedias)
  if (filasAMedias.length > 0) avisar(avisoDeFechasAMedias(filasAMedias.length))
  return { convocatorias: filas.filter(esConvocatoria), filasAMedias }
}

function leerFilas(hoja: Hoja): FilaDelCalendario[] {
  const [titulos = [], ...filas] = hoja.getDataRange().getValues()
  const columna = (dato: keyof Convocatoria) =>
    columnaConTitulo(titulos, TITULOS[dato], NOMBRE_DE_LA_HOJA)
  const columnas = {
    inicioDeInscripciones: columna('inicioDeInscripciones'),
    cierreDeInscripciones: columna('cierreDeInscripciones'),
    anulacionDeRecibos: columna('anulacionDeRecibos'),
    inicioDelTaller: columna('inicioDelTaller'),
  }
  return filas.map((fila) => ({
    inicioDeInscripciones: fila[columnas.inicioDeInscripciones],
    cierreDeInscripciones: fila[columnas.cierreDeInscripciones],
    anulacionDeRecibos: fila[columnas.anulacionDeRecibos],
    inicioDelTaller: fila[columnas.inicioDelTaller],
  }))
}

function esConvocatoria(fila: FilaDelCalendario): fila is Convocatoria {
  return Object.values(fila).every((celda) => celda instanceof Date)
}

function tieneFechasAMedias(fila: FilaDelCalendario): boolean {
  return Object.values(fila).some((celda) => celda !== '') && !esConvocatoria(fila)
}

function avisoDeFechasAMedias(cantidad: number): string {
  return (
    `Filas de BD_Calendario con fechas incompletas o escritas como texto: ${cantidad}. ` +
    'No cuentan para la app, la landing ni los correos; revisa que sus cuatro fechas sean fechas.'
  )
}
