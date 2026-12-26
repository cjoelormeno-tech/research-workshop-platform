// H12: los recordatorios de pago. Los llama cada mañana un activador diario de Apps Script.
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { documentosConComprobante } from '../pagos/comprobantes-de-pago.ts'
import { recibosVigentes } from '../pagos/recibos.ts'
import { leerPreinscripciones } from '../preinscripcion/preinscripciones.ts'
import { correoDelPrimerRecordatorio } from '../recordatorios/correo-del-primer-recordatorio.ts'
import { tocaElPrimerRecordatorio } from '../recordatorios/primer-recordatorio.ts'
import {
  documentosConRecordatorio,
  filaDelPrimerRecordatorio,
} from '../recordatorios/recordatorios-enviados.ts'
import { leerBdCalendario } from './calendario.ts'
import {
  abrirComprobantesDePago,
  abrirPreinscripciones,
  abrirRecibos,
  abrirRecordatorios,
  agregarFilaComoTexto,
  egresadoAlDia,
  propiedadObligatoria,
} from './compartido.ts'
import { enviarCorreo, sinDirecciones } from './correo.ts'
import { PROPIEDAD_URL_DE_LA_APP } from './paso-panel-de-pagos.ts'

export function enviarRecordatorios(): void {
  const ahora = new Date()
  const propiedades = PropertiesService.getScriptProperties()
  const urlDeLaApp = propiedadObligatoria(propiedades, PROPIEDAD_URL_DE_LA_APP)
  const { convocatorias, zonaHoraria } = leerBdCalendario()
  const recibos = recibosVigentes(abrirRecibos(propiedades))
  // Quien subió una captura no válida ya recibió el correo B4, con el motivo (H11).
  const conComprobante = documentosConComprobante(abrirComprobantesDePago(propiedades))
  const recordatorios = abrirRecordatorios(propiedades)
  const conRecordatorio = documentosConRecordatorio(recordatorios)
  for (const { documento, fecha } of leerPreinscripciones(abrirPreinscripciones(propiedades))) {
    if (conComprobante.has(documento) || conRecordatorio.has(documento)) continue
    // La de su preinscripción: cuando cierra, sus egresados ya no reciben recordatorios.
    const convocatoria = convocatoriaVigente(convocatorias, fecha)
    const recibo = recibos.get(documento)
    if (!recibo || !convocatoria) continue
    const { cierreDeInscripciones } = convocatoria
    const fechasDelEgresado = { preinscritoEl: fecha, reciboEl: recibo.fecha, cierreDeInscripciones }
    if (!tocaElPrimerRecordatorio(fechasDelEgresado, ahora)) continue
    const fechas = convocatoriaEnPalabras(convocatoria, zonaHoraria)
    // El correo sale antes de anotarlo: si falla, se intenta la mañana siguiente, y los demás
    // salen igual.
    try {
      enviarCorreo(
        correoDelPrimerRecordatorio(egresadoAlDia(propiedades, documento), fechas, urlDeLaApp),
      )
      const [titulos = []] = recordatorios.getDataRange().getValues()
      agregarFilaComoTexto(recordatorios, filaDelPrimerRecordatorio(titulos, documento, ahora))
    } catch (error) {
      console.error('No se pudo enviar un recordatorio de pago.', sinDirecciones(String(error)))
    }
  }
}
