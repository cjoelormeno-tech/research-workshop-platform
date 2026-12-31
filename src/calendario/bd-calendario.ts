// Lee BD_Calendario: una fila por convocatoria con sus cuatro fechas (Joel, 12/12).
// Recibe la hoja de Google Sheets (en las pruebas, un doble en memoria).
import { columnaConTitulo } from '../hojas/hoja.ts'
import type { Hoja } from '../hojas/hoja.ts'
import { yaPasoElCierre } from './convocatoria-vigente.ts'
import type { Convocatoria } from './convocatoria-vigente.ts'
import { diasEntre } from './dias-de-lima.ts'

const NOMBRE_DE_LA_HOJA = 'BD_Calendario'
const TITULOS: Record<keyof Convocatoria, string> = {
  inicioDeInscripciones: 'Inicio de inscripciones y pagos',
  cierreDeInscripciones: 'Cierre de inscripciones y pagos',
  anulacionDeRecibos: 'Anulación de recibos',
  inicioDelTaller: 'Inicio del taller',
}

// Lo que hay en las cuatro columnas de una fila: puede faltar una fecha o ser un texto.
export type FilaDelCalendario = Record<keyof Convocatoria, unknown>

// Una fila a la que le falta alguna fecha (vacía o escrita como texto), o que cierra antes de
// abrir, no es una convocatoria: la landing no puede mostrarla ni la app abrir con ella.
// avisar recibe un mensaje técnico para el registro, sin contar las filas que aún no tienen
// ninguna fecha (borradores).
export function leerCalendario(
  hoja: Hoja,
  avisar: (mensaje: string) => void = () => {},
): { convocatorias: Convocatoria[]; filasMalEscritas: FilaDelCalendario[] } {
  const filas = leerFilas(hoja)
  const filasMalEscritas = filas.filter(estaMalEscrita)
  if (filasMalEscritas.length > 0) avisar(avisoDeFilasMalEscritas(filasMalEscritas.length))
  return { convocatorias: filas.filter(esConvocatoria), filasMalEscritas }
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
  return tieneSusCuatroFechas(fila) && !cierraAntesDeAbrir(fila)
}

function tieneSusCuatroFechas(fila: FilaDelCalendario): fila is Convocatoria {
  return Object.values(fila).every((celda) => celda instanceof Date)
}

// Por ejemplo, con el año mal escrito en el inicio o en el cierre.
function cierraAntesDeAbrir({
  inicioDeInscripciones,
  cierreDeInscripciones,
}: FilaDelCalendario): boolean {
  return (
    inicioDeInscripciones instanceof Date &&
    cierreDeInscripciones instanceof Date &&
    diasEntre(inicioDeInscripciones, cierreDeInscripciones) < 0
  )
}

// Si una fila mal escrita podría ser la de la convocatoria abierta. No lo son la siguiente,
// que alguien está llenando y aún no abre, ni una que ya cerró.
export function podriaSerLaAbierta(fila: FilaDelCalendario, ahora: Date): boolean {
  if (cierraAntesDeAbrir(fila)) return true
  const { inicioDeInscripciones, cierreDeInscripciones } = fila
  const aunNoAbre = inicioDeInscripciones instanceof Date && inicioDeInscripciones > ahora
  const yaCerro =
    cierreDeInscripciones instanceof Date && yaPasoElCierre(cierreDeInscripciones, ahora)
  return !aunNoAbre && !yaCerro
}

function estaMalEscrita(fila: FilaDelCalendario): boolean {
  return Object.values(fila).some((celda) => celda !== '') && !esConvocatoria(fila)
}

function avisoDeFilasMalEscritas(cantidad: number): string {
  return (
    'Filas de BD_Calendario con fechas incompletas, escritas como texto o con el cierre antes ' +
    `del inicio: ${cantidad}. No cuentan para la app, la landing ni los correos; revisa sus ` +
    'cuatro fechas.'
  )
}
