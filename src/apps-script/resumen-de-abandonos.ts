// H13: el resumen de quienes dejaron su inscripción a medias, para los asesores de Ventas.
// Lo llama cada mañana su activador diario de Apps Script.
import { filaDelAbandono, leerPasosAvisados } from '../abandonos/abandonos-avisados.ts'
import type { PasoAvisado } from '../abandonos/abandonos-avisados.ts'
import { correosDeLosAsesores } from '../abandonos/asesores-de-ventas.ts'
import { correoDelResumen } from '../abandonos/correo-del-resumen.ts'
import type { Abandono } from '../abandonos/correo-del-resumen.ts'
import { dondeSeQuedo } from '../abandonos/donde-se-quedo.ts'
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

export function enviarResumenDeAbandonos(): void {
  const ahora = new Date()
  const propiedades = PropertiesService.getScriptProperties()
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const abandonos = [...leerRastros(propiedades)].flatMap(([documento, rastro]) => {
    const pendiente = dondeSeQuedo(rastro)
    if (!pendiente || !esAbandono(pendiente.desde, ahora)) return []
    return [{ ...pendiente, egresado: egresadoConDocumento(egresados, documento) }]
  })
  const avisados = abrirAbandonosAvisados(propiedades)
  const nuevos = losQueFaltaAvisar(abandonos, leerPasosAvisados(avisados))
  if (nuevos.length === 0) return
  const [titulos = []] = avisados.getDataRange().getValues()
  for (const { egresado, paso } of nuevos) {
    agregarFilaComoTexto(avisados, filaDelAbandono(titulos, { documento: egresado.documento, paso }, ahora))
  }
  enviarCorreo(correoDelResumen(nuevos, correosDeLosAsesores(abrirAsesoresDeVentas(propiedades))))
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
