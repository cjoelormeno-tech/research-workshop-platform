// H12: los recordatorios de pago. Los llama cada mañana un activador diario de Apps Script.
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { recibosVigentes } from '../pagos/recibos.ts'
import { leerPreinscripciones } from '../preinscripcion/preinscripciones.ts'
import { correoDelPrimerRecordatorio } from '../recordatorios/correo-del-primer-recordatorio.ts'
import { tocaElPrimerRecordatorio } from '../recordatorios/primer-recordatorio.ts'
import { leerBdCalendario } from './calendario.ts'
import {
  abrirPreinscripciones,
  abrirRecibos,
  egresadoAlDia,
  propiedadObligatoria,
} from './compartido.ts'
import { enviarCorreo } from './correo.ts'
import { PROPIEDAD_URL_DE_LA_APP } from './paso-panel-de-pagos.ts'

export function enviarRecordatorios(): void {
  const ahora = new Date()
  const propiedades = PropertiesService.getScriptProperties()
  const urlDeLaApp = propiedadObligatoria(propiedades, PROPIEDAD_URL_DE_LA_APP)
  const { convocatorias, zonaHoraria } = leerBdCalendario()
  const recibos = recibosVigentes(abrirRecibos(propiedades))
  for (const { documento, fecha } of leerPreinscripciones(abrirPreinscripciones(propiedades))) {
    const convocatoria = convocatoriaVigente(convocatorias, ahora)
    const recibo = recibos.get(documento)
    if (!recibo || !convocatoria) continue
    const { cierreDeInscripciones } = convocatoria
    const fechasDelEgresado = { preinscritoEl: fecha, reciboEl: recibo.fecha, cierreDeInscripciones }
    if (!tocaElPrimerRecordatorio(fechasDelEgresado, ahora)) continue
    const fechas = convocatoriaEnPalabras(convocatoria, zonaHoraria)
    enviarCorreo(
      correoDelPrimerRecordatorio(egresadoAlDia(propiedades, documento), fechas, urlDeLaApp),
    )
  }
}
