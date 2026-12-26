// H12: los recordatorios de pago. Los llama cada mañana un activador diario de Apps Script.
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import type { Convocatoria } from '../calendario/convocatoria-vigente.ts'
import { horaDeLima } from '../calendario/dias-de-lima.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { Correo } from '../correos/correo.ts'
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
  abrirDatosActualizados,
  abrirPreinscripciones,
  abrirRecibos,
  abrirRecordatorios,
  agregarFilaComoTexto,
  conElCandado,
  egresadoConDocumento,
  leerEgresadosAlDia,
  propiedadObligatoria,
} from './compartido.ts'
import { enviarCorreo, sinDirecciones } from './correo.ts'
import { PROPIEDAD_URL_DE_LA_APP } from './paso-panel-de-pagos.ts'

type Pestana = GoogleAppsScript.Spreadsheet.Sheet

// El activador corre entre las 8 y las 9 de la mañana, hora de Lima; hasta el mediodía queda
// margen si se atrasa o si hay que ejecutarlo a mano.
const HORA_DE_INICIO = 8
const HORA_DE_FIN = 12
// Las filas de una hoja se cuentan desde 1, y la primera es la de los títulos.
const PRIMERA_FILA_CON_DATOS = 2

// Apps Script deja que el navegador llame a cualquier función visible, y Google no documenta
// que un activador pueda llamar a una que no lo es. Por eso no recibe ni devuelve nada y solo
// trabaja en la mañana: quien la llame por su cuenta solo consigue que salgan, una vez, los
// correos que tocaban esa misma mañana.
export function enviarRecordatorios(): void {
  const ahora = new Date()
  const hora = horaDeLima(ahora)
  if (hora < HORA_DE_INICIO || hora >= HORA_DE_FIN) return
  const propiedades = PropertiesService.getScriptProperties()
  const urlDeLaApp = propiedadObligatoria(propiedades, PROPIEDAD_URL_DE_LA_APP)
  const { convocatorias, zonaHoraria } = leerBdCalendario()
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const recibos = recibosVigentes(abrirRecibos(propiedades))
  const comprobantes = abrirComprobantesDePago(propiedades)
  const recordatorios = abrirRecordatorios(propiedades)
  const sinPendiente = yaNoLoNecesitan(comprobantes, recordatorios)
  const preinscripciones = leerPreinscripciones(abrirPreinscripciones(propiedades))
  let fallas = 0
  for (const [indice, { documento, fecha }] of preinscripciones.entries()) {
    const recibo = recibos.get(documento)
    if (!recibo || sinPendiente.has(documento)) continue
    // Si uno falla, se intenta la mañana siguiente, y los demás salen igual.
    try {
      const convocatoria = convocatoriaDe(convocatorias, fecha)
      const { cierreDeInscripciones } = convocatoria
      const fechasDelEgresado = { preinscritoEl: fecha, reciboEl: recibo.fecha, cierreDeInscripciones }
      if (!tocaElPrimerRecordatorio(fechasDelEgresado, ahora)) continue
      const correo = correoDelPrimerRecordatorio(
        egresadoConDocumento(egresados, documento),
        convocatoriaEnPalabras(convocatoria, zonaHoraria),
        urlDeLaApp,
      )
      // Un candado por correo: quien usa la app a esa hora no espera a que salgan todos.
      conElCandado(() => anotarYEnviar(comprobantes, recordatorios, documento, correo, ahora))
    } catch (error) {
      fallas += 1
      console.error(
        `No se pudo enviar el recordatorio de pago de la fila ${indice + PRIMERA_FILA_CON_DATOS} de "Preinscripciones".`,
        sinDirecciones(String(error)),
      )
    }
  }
  // Google solo le avisa a la cuenta dueña si la ejecución termina con error.
  if (fallas > 0) {
    throw new Error(`Recordatorios de pago que no salieron: ${fallas}. Revisa el registro de ejecuciones.`)
  }
}

// La convocatoria en que se preinscribió, no la vigente: cuando cierra, sus egresados ya no
// reciben recordatorios. Si su fila falta o tiene una fecha mal escrita, la que se encuentra
// es la siguiente, que aún no había abierto: su fecha límite no es la del egresado.
function convocatoriaDe(convocatorias: readonly Convocatoria[], preinscritoEl: Date): Convocatoria {
  const convocatoria = convocatoriaVigente(convocatorias, preinscritoEl)
  if (!convocatoria || preinscritoEl < convocatoria.inicioDeInscripciones) {
    throw new Error('No hay una convocatoria en BD_Calendario para esa preinscripción.')
  }
  return convocatoria
}

// Con el candado puesto: vuelve a revisar que haga falta, porque mientras salían los demás
// el egresado pudo subir su comprobante. A diferencia del recibo, se anota antes de enviar:
// cualquiera puede llamar a enviarRecordatorios, y si la hoja no guardara la fila, cada
// llamada repetiría el correo. Si el correo falla, se borra la fila y toca otra vez mañana.
function anotarYEnviar(
  comprobantes: Pestana,
  recordatorios: Pestana,
  documento: string,
  correo: Correo,
  ahora: Date,
): void {
  if (yaNoLoNecesitan(comprobantes, recordatorios).has(documento)) return
  const [titulos = []] = recordatorios.getDataRange().getValues()
  agregarFilaComoTexto(recordatorios, filaDelPrimerRecordatorio(titulos, documento, ahora))
  // Sheets rechaza una fila recién al aplicar los cambios.
  SpreadsheetApp.flush()
  try {
    enviarCorreo(correo)
  } catch (error) {
    recordatorios.deleteRow(recordatorios.getLastRow())
    throw error
  }
}

// Quienes ya subieron su comprobante o ya recibieron el recordatorio. Quien subió una
// captura no válida tampoco lo necesita: ya recibió el correo B4, con el motivo (H11).
function yaNoLoNecesitan(comprobantes: Pestana, recordatorios: Pestana): Set<string> {
  return new Set([
    ...documentosConComprobante(comprobantes),
    ...documentosConRecordatorio(recordatorios),
  ])
}
