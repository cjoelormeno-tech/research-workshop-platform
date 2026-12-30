// H13: el resumen de quienes dejaron su inscripción a medias, para los asesores de Ventas.
// Lo llama cada mañana su activador diario de Apps Script.
import { filaDelAbandono, leerPasosAvisados } from '../abandonos/abandonos-avisados.ts'
import type { PasoAvisado } from '../abandonos/abandonos-avisados.ts'
import { DOMINIO_DE_LOS_ASESORES, leerAsesores } from '../abandonos/asesores-de-ventas.ts'
import { correoDelResumen } from '../abandonos/correo-del-resumen.ts'
import type { Abandono } from '../abandonos/correo-del-resumen.ts'
import { dondeSeQuedo } from '../abandonos/donde-se-quedo.ts'
import type { PasoPendiente } from '../abandonos/donde-se-quedo.ts'
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import { esElMismoDia } from '../calendario/dias-de-lima.ts'
import type { Correo } from '../correos/correo.ts'
import { estanAbiertasLasInscripciones } from '../ingreso/requisitos.ts'
import { cadaManana } from './cada-manana.ts'
import { leerBdCalendario } from './calendario.ts'
import {
  abrirAbandonosAvisados,
  abrirAsesoresDeVentas,
  abrirDatosActualizados,
  agregarFilaComoTexto,
  conElCandado,
  egresadoConDocumento,
  leerEgresadosAlDia,
} from './compartido.ts'
import type { Propiedades } from './compartido.ts'
import { enviarCorreo } from './correo.ts'
import { leerRastros } from './rastros.ts'

type Pestana = GoogleAppsScript.Spreadsheet.Sheet

// Joel (19/12, P36): abandonó quien lleva más de 48 horas en el mismo paso.
const HORAS_PARA_CONTAR_COMO_ABANDONO = 48
const UNA_HORA_MS = 60 * 60 * 1000

export function enviarResumenDeAbandonos(): void {
  cadaManana('El resumen de abandonos no salió completo.', enviarElResumenDe)
}

function enviarElResumenDe(ahora: Date): void {
  const inicio = inicioDeLaConvocatoriaAbierta(ahora)
  if (!inicio) return
  const propiedades = PropertiesService.getScriptProperties()
  const avisados = abrirAbandonosAvisados(propiedades)
  const pasosAvisados = leerPasosAvisados(avisados)
  if (yaSalioHoy(pasosAvisados, ahora)) return
  const { abandonos, sinRevisar } = buscarAbandonos(propiedades, pasosAvisados, inicio, ahora)
  const porCorregir = sinRevisar > 0 ? [`Egresados que no se pudieron revisar: ${sinRevisar}.`] : []
  if (abandonos.length > 0) {
    const { correos, filasMalEscritas } = leerAsesores(abrirAsesoresDeVentas(propiedades))
    if (filasMalEscritas.length > 0) {
      const filas = filasMalEscritas.join(', ')
      porCorregir.push(
        `Correos de "Asesores de ventas" mal escritos o que no son ${DOMINIO_DE_LOS_ASESORES}, en las filas: ${filas}.`,
      )
    }
    const correo = correoDelResumen(abandonos, correos)
    // El candado va después de leer lo demás: quien usa la app a esa hora casi no espera.
    conElCandado(() => {
      // Otra ejecución pudo enviarlo mientras esta esperaba.
      if (yaSalioHoy(leerPasosAvisados(avisados), ahora)) return
      anotarYEnviar(avisados, pasosDeHoy(abandonos, ahora), correo)
    })
  }
  if (porCorregir.length > 0) throw new Error(porCorregir.join(' '))
}

// undefined si las inscripciones están cerradas: tras el cierre, la vigente es la siguiente,
// que aún no abre. Si la app sigue abierta, a BD_Calendario le falta la fila o tiene una
// fecha mal escrita, y sin este error el resumen dejaría de salir sin que nadie lo note.
function inicioDeLaConvocatoriaAbierta(ahora: Date): Date | undefined {
  const convocatoria = convocatoriaVigente(leerBdCalendario().convocatorias, ahora)
  if (convocatoria && convocatoria.inicioDeInscripciones <= ahora) {
    return convocatoria.inicioDeInscripciones
  }
  if (estanAbiertasLasInscripciones(ahora)) {
    throw new Error('BD_Calendario no tiene la convocatoria abierta: revisa sus cuatro fechas.')
  }
  return undefined
}

// Los que aún no se avisan en esta convocatoria, y cuántos egresados no se pudieron revisar.
function buscarAbandonos(
  propiedades: Propiedades,
  pasosAvisados: readonly PasoAvisado[],
  inicio: Date,
  ahora: Date,
): { abandonos: Abandono[]; sinRevisar: number } {
  const avisadosEnLaConvocatoria = pasosAvisados.filter(({ fecha }) => fecha >= inicio)
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const abandonos: Abandono[] = []
  let sinRevisar = 0
  for (const [documento, rastro] of leerRastros(propiedades, inicio)) {
    try {
      const pendiente = dondeSeQuedo(rastro)
      if (!pendiente || yaSeAviso(avisadosEnLaConvocatoria, documento, pendiente)) continue
      if (!esAbandono(pendiente, ahora)) continue
      abandonos.push({ ...pendiente, egresado: egresadoConDocumento(egresados, documento) })
    } catch (error) {
      sinRevisar += 1
      console.error('No se pudo revisar a un egresado para el resumen de abandonos.', String(error))
    }
  }
  return { abandonos, sinRevisar }
}

// Un solo resumen por día, aunque llamen a la función varias veces en la mañana.
function yaSalioHoy(pasosAvisados: readonly PasoAvisado[], ahora: Date): boolean {
  return pasosAvisados.some(({ fecha }) => esElMismoDia(fecha, ahora))
}

function yaSeAviso(
  pasosAvisados: readonly PasoAvisado[],
  documento: string,
  { paso }: PasoPendiente,
): boolean {
  return pasosAvisados.some((avisado) => avisado.documento === documento && avisado.paso === paso)
}

function esAbandono({ paso, desde }: PasoPendiente, ahora: Date): boolean {
  if (Number.isNaN(desde.getTime())) throw new Error(`Hay una fecha dañada en el paso "${paso}".`)
  const horasEnElPaso = (ahora.getTime() - desde.getTime()) / UNA_HORA_MS
  return horasEnElPaso > HORAS_PARA_CONTAR_COMO_ABANDONO
}

function pasosDeHoy(abandonos: readonly Abandono[], ahora: Date): PasoAvisado[] {
  return abandonos.map(({ egresado: { documento }, paso }) => ({ documento, paso, fecha: ahora }))
}

// Se anota antes de enviar: cualquiera puede llamar a enviarResumenDeAbandonos, y si la hoja
// no guardara las filas, cada llamada repetiría el correo. Si una fila o el correo fallan, se
// borran las que quedaron y toca otra vez mañana.
function anotarYEnviar(avisados: Pestana, pasos: readonly PasoAvisado[], correo: Correo): void {
  const [titulos = []] = avisados.getDataRange().getValues()
  const primeraFila = avisados.getLastRow() + 1
  try {
    for (const paso of pasos) agregarFilaComoTexto(avisados, filaDelAbandono(titulos, paso))
    // Sheets rechaza una fila recién al aplicar los cambios.
    SpreadsheetApp.flush()
    enviarCorreo(correo)
  } catch (error) {
    borrarDesde(avisados, primeraFila, pasos.length)
    throw error
  }
}

// Si tampoco se puede, alguien tiene que hacerlo a mano: con la fila puesta, a ese egresado ya
// no se le avisaría.
function borrarDesde(avisados: Pestana, primeraFila: number, anotadas: number): void {
  try {
    const cuantas = avisados.getLastRow() - primeraFila + 1
    if (cuantas > 0) avisados.deleteRows(primeraFila, cuantas)
  } catch (error) {
    const filas = Array.from({ length: anotadas }, (_, i) => primeraFila + i).join(', ')
    console.error(
      `Borra a mano estas filas de "Abandonos avisados", o su correo no saldrá: ${filas}.`,
      String(error),
    )
  }
}
