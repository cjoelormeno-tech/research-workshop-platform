// H13: el resumen de quienes dejaron su inscripción a medias, para los asesores de Ventas.
// Lo llama cada mañana su activador diario de Apps Script.
import { correosDeLosAsesores } from '../abandonos/asesores-de-ventas.ts'
import { correoDelResumen } from '../abandonos/correo-del-resumen.ts'
import { dondeSeQuedo } from '../abandonos/donde-se-quedo.ts'
import { leerIngresos } from '../ingreso/ingresos.ts'
import {
  abrirAsesoresDeVentas,
  abrirDatosActualizados,
  abrirIngresos,
  egresadoConDocumento,
  leerEgresadosAlDia,
} from './compartido.ts'
import { enviarCorreo } from './correo.ts'

// Joel (19/12, P36): abandonó quien lleva más de 48 horas en el mismo paso.
const HORAS_PARA_CONTAR_COMO_ABANDONO = 48
const UNA_HORA_MS = 60 * 60 * 1000

export function enviarResumenDeAbandonos(): void {
  const ahora = new Date()
  const propiedades = PropertiesService.getScriptProperties()
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const abandonos = leerIngresos(abrirIngresos(propiedades)).flatMap(({ documento, fecha }) => {
    const pendiente = dondeSeQuedo({ ingreso: fecha })
    if (!pendiente || !esAbandono(pendiente.desde, ahora)) return []
    return [{ ...pendiente, egresado: egresadoConDocumento(egresados, documento) }]
  })
  if (abandonos.length === 0) return
  enviarCorreo(correoDelResumen(abandonos, correosDeLosAsesores(abrirAsesoresDeVentas(propiedades))))
}

function esAbandono(desde: Date, ahora: Date): boolean {
  return ahora.getTime() - desde.getTime() > HORAS_PARA_CONTAR_COMO_ABANDONO * UNA_HORA_MS
}
