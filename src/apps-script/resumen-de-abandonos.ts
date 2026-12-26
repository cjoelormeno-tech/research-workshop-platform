// H13: el resumen de quienes dejaron su inscripción a medias, para los asesores de Ventas.
// Lo llama cada mañana su activador diario de Apps Script.
import { filaDelAbandono, leerPasosAvisados } from '../abandonos/abandonos-avisados.ts'
import type { PasoAvisado } from '../abandonos/abandonos-avisados.ts'
import { correosDeLosAsesores } from '../abandonos/asesores-de-ventas.ts'
import { correoDelResumen } from '../abandonos/correo-del-resumen.ts'
import type { Abandono } from '../abandonos/correo-del-resumen.ts'
import { dondeSeQuedo } from '../abandonos/donde-se-quedo.ts'
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import { horaDeLima } from '../calendario/dias-de-lima.ts'
import type { Correo } from '../correos/correo.ts'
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
import { enviarCorreo, sinDirecciones } from './correo.ts'
import { leerRastros } from './rastros.ts'

type Pestana = GoogleAppsScript.Spreadsheet.Sheet

// Joel (19/12, P36): abandonó quien lleva más de 48 horas en el mismo paso.
const HORAS_PARA_CONTAR_COMO_ABANDONO = 48
const UNA_HORA_MS = 60 * 60 * 1000
// Joel (19/12, P37): a las 8 de la mañana. Hasta el mediodía queda margen si el activador se
// atrasa o si hay que ejecutarlo a mano.
const HORA_DE_INICIO = 8
const HORA_DE_FIN = 12

// Como el navegador puede llamar a cualquier función visible, no recibe ni devuelve nada y
// solo trabaja en la mañana: quien la llame por su cuenta solo consigue que salga, una vez, el
// resumen que tocaba esa misma mañana.
export function enviarResumenDeAbandonos(): void {
  const ahora = new Date()
  const hora = horaDeLima(ahora)
  if (hora < HORA_DE_INICIO || hora >= HORA_DE_FIN) return
  // Tras el cierre, la vigente es la siguiente, que aún no abrió: nadie la dejó a medias.
  const convocatoria = convocatoriaVigente(leerBdCalendario().convocatorias, ahora)
  if (!convocatoria) return
  const { inicioDeInscripciones: inicio } = convocatoria
  const propiedades = PropertiesService.getScriptProperties()
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const abandonos = [...leerRastros(propiedades, inicio)].flatMap(([documento, rastro]) => {
    const pendiente = dondeSeQuedo(rastro)
    if (!pendiente || pendiente.desde < inicio || !esAbandono(pendiente.desde, ahora)) return []
    return [{ ...pendiente, egresado: egresadoConDocumento(egresados, documento) }]
  })
  if (abandonos.length === 0) return
  // El candado va después de leer lo demás: quien usa la app a esa hora casi no espera.
  conElCandado(() => {
    const avisados = abrirAbandonosAvisados(propiedades)
    const nuevos = losQueFaltaAvisar(
      abandonos,
      leerPasosAvisados(avisados).filter(({ fecha }) => fecha >= inicio),
    )
    if (nuevos.length === 0) return
    const asesores = correosDeLosAsesores(abrirAsesoresDeVentas(propiedades))
    const pasos = nuevos.map(({ egresado: { documento }, paso }) => ({ documento, paso, fecha: ahora }))
    anotarYEnviar(avisados, pasos, correoDelResumen(nuevos, asesores))
  })
}

// Se anota antes de enviar: cualquiera puede llamar a enviarResumenDeAbandonos, y si la hoja
// no guardara las filas, cada llamada repetiría el correo. Si una fila o el correo fallan, se
// borran las que quedaron y toca otra vez mañana.
function anotarYEnviar(avisados: Pestana, pasos: readonly PasoAvisado[], correo: Correo): void {
  const [titulos = []] = avisados.getDataRange().getValues()
  const ultimaFila = avisados.getLastRow()
  try {
    for (const paso of pasos) agregarFilaComoTexto(avisados, filaDelAbandono(titulos, paso))
    // Sheets rechaza una fila recién al aplicar los cambios.
    SpreadsheetApp.flush()
    enviarCorreo(correo)
  } catch (error) {
    // MailApp puede poner la dirección de un asesor en su error, y quien llame a la función
    // desde el navegador lo vería.
    console.error('No se pudo enviar el resumen de abandonos.', sinDirecciones(String(error)))
    const agregadas = avisados.getLastRow() - ultimaFila
    if (agregadas > 0) avisados.deleteRows(ultimaFila + 1, agregadas)
    throw new Error('El resumen de abandonos no salió. Revisa el registro de ejecuciones.')
  }
}

function losQueFaltaAvisar(
  abandonos: readonly Abandono[],
  pasosAvisados: readonly PasoAvisado[],
): Abandono[] {
  return abandonos.filter(
    ({ egresado, paso }) =>
      !pasosAvisados.some((avisado) => avisado.documento === egresado.documento && avisado.paso === paso),
  )
}

function esAbandono(desde: Date, ahora: Date): boolean {
  return ahora.getTime() - desde.getTime() > HORAS_PARA_CONTAR_COMO_ABANDONO * UNA_HORA_MS
}
