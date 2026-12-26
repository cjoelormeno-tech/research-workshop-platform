// Fechas de BD_Calendario escritas con palabras ("miércoles 3 de febrero de 2027"), para
// que nadie confunda el día con el mes.
import type { Convocatoria } from './convocatoria-vigente.ts'

export type FechasEnPalabras = Record<keyof Convocatoria, string>

const DIAS_DE_LA_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

// Sheets entrega cada fecha a la medianoche de la zona horaria de la hoja: se lee el día
// en esa zona. Los nombres no dependen del idioma que tenga instalado el servidor.
export function fechaEnPalabras(fecha: Date, zonaHoraria: string): string {
  const { anio, mes, dia } = diaEnLaZona(fecha, zonaHoraria)
  const diaDeLaSemana = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay()
  return `${DIAS_DE_LA_SEMANA[diaDeLaSemana]} ${diaMesYAnio(fecha, zonaHoraria)}`
}

// "21 de diciembre de 2026": como fechaEnPalabras, sin el día de la semana.
export function diaMesYAnio(fecha: Date, zonaHoraria: string): string {
  const { anio, mes, dia } = diaEnLaZona(fecha, zonaHoraria)
  return `${dia} de ${MESES[mes - 1]} de ${anio}`
}

export function diaEnLaZona(fecha: Date, zonaHoraria: string) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: zonaHoraria,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(fecha)
  const numero = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value)
  return { anio: numero('year'), mes: numero('month'), dia: numero('day') }
}

export function convocatoriaEnPalabras(
  convocatoria: Convocatoria,
  zonaHoraria: string,
): FechasEnPalabras {
  return {
    inicioDeInscripciones: fechaEnPalabras(convocatoria.inicioDeInscripciones, zonaHoraria),
    cierreDeInscripciones: fechaEnPalabras(convocatoria.cierreDeInscripciones, zonaHoraria),
    anulacionDeRecibos: fechaEnPalabras(convocatoria.anulacionDeRecibos, zonaHoraria),
    inicioDelTaller: fechaEnPalabras(convocatoria.inicioDelTaller, zonaHoraria),
  }
}
