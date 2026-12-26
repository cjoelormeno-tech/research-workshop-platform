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
import { leerBdCalendario } from './calendario.ts'
import {
  abrirAbandonosAvisados,
  abrirAsesoresDeVentas,
  abrirDatosActualizados,
  agregarFilaComoTexto,
  egresadoConDocumento,
  leerEgresadosAlDia,
} from './compartido.ts'
import { enviarCorreo } from './correo.ts'
import { leerRastros } from './rastros.ts'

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
  const avisados = abrirAbandonosAvisados(propiedades)
  const nuevos = losQueFaltaAvisar(
    abandonos,
    leerPasosAvisados(avisados).filter(({ fecha }) => fecha >= inicio),
  )
  if (nuevos.length === 0) return
  const correo = correoDelResumen(nuevos, correosDeLosAsesores(abrirAsesoresDeVentas(propiedades)))
  const [titulos = []] = avisados.getDataRange().getValues()
  for (const { egresado, paso } of nuevos) {
    const avisado = { documento: egresado.documento, paso, fecha: ahora }
    agregarFilaComoTexto(avisados, filaDelAbandono(titulos, avisado))
  }
  enviarCorreo(correo)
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
