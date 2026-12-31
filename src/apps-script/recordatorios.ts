// H12: los recordatorios de pago. Los llama cada mañana un activador diario de Apps Script.
import { convocatoriaVigente } from '../calendario/convocatoria-vigente.ts'
import type { Convocatoria } from '../calendario/convocatoria-vigente.ts'
import { convocatoriaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { comprobantesEnRevision, documentosConComprobante } from '../pagos/comprobantes-de-pago.ts'
import { recibosVigentes } from '../pagos/recibos.ts'
import { leerValidaciones } from '../pagos/validaciones-de-pago.ts'
import { leerPreinscripciones } from '../preinscripcion/preinscripciones.ts'
import { correoDeLaVispera } from '../recordatorios/correo-de-la-vispera.ts'
import { correoDelPrimerRecordatorio } from '../recordatorios/correo-del-primer-recordatorio.ts'
import { correoDelUltimoDia } from '../recordatorios/correo-del-ultimo-dia.ts'
import { recordatorioQueToca } from '../recordatorios/recordatorio-que-toca.ts'
import type { Recordatorio } from '../recordatorios/recordatorio-que-toca.ts'
import {
  filaDelRecordatorio,
  leerRecordatoriosEnviados,
} from '../recordatorios/recordatorios-enviados.ts'
import type { RecordatorioAnotado } from '../recordatorios/recordatorios-enviados.ts'
import { anotarYEnviar } from './anotar-y-enviar.ts'
import { cadaManana } from './cada-manana.ts'
import { leerBdCalendario } from './calendario.ts'
import {
  abrirComprobantesDePago,
  abrirDatosActualizados,
  abrirPreinscripciones,
  abrirRecibos,
  abrirRecordatorios,
  abrirValidacionesDePago,
  conElCandado,
  egresadoConDocumento,
  leerEgresadosAlDia,
  propiedadObligatoria,
} from './compartido.ts'
import { sinDirecciones } from './correo.ts'
import { PROPIEDAD_URL_DE_LA_APP } from './paso-panel-de-pagos.ts'

type Pestana = GoogleAppsScript.Spreadsheet.Sheet

// Las filas de una hoja se cuentan desde 1, y la primera es la de los títulos.
const PRIMERA_FILA_CON_DATOS = 2

const CORREOS = {
  'T2.1': correoDelPrimerRecordatorio,
  'T2.2': correoDeLaVispera,
  'T2.3': correoDelUltimoDia,
}

export function enviarRecordatorios(): void {
  cadaManana('Los recordatorios de pago no salieron completos.', enviarLosRecordatoriosDe)
}

function enviarLosRecordatoriosDe(ahora: Date): void {
  const propiedades = PropertiesService.getScriptProperties()
  const urlDeLaApp = propiedadObligatoria(propiedades, PROPIEDAD_URL_DE_LA_APP)
  const { convocatorias, zonaHoraria } = leerBdCalendario()
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  const recibos = recibosVigentes(abrirRecibos(propiedades))
  const comprobantes = abrirComprobantesDePago(propiedades)
  const recordatorios = abrirRecordatorios(propiedades)
  const validaciones = abrirValidacionesDePago(propiedades)
  const yaPagaron = documentosConPago(comprobantes, validaciones)
  const conComprobante = documentosConComprobante(comprobantes)
  const enviados = leerRecordatoriosEnviados(recordatorios)
  const preinscripciones = leerPreinscripciones(abrirPreinscripciones(propiedades))
  let fallas = 0
  for (const [indice, { documento, fecha }] of preinscripciones.entries()) {
    const recibo = recibos.get(documento)
    if (!recibo || yaPagaron.has(documento)) continue
    // Si uno falla, se intenta la mañana siguiente, y los demás salen igual.
    try {
      const convocatoria = convocatoriaDe(convocatorias, fecha)
      const pagoPendiente = {
        preinscritoEl: fecha,
        reciboEl: recibo.fecha,
        cierreDeInscripciones: convocatoria.cierreDeInscripciones,
        tieneCapturaNoValida: conComprobante.has(documento),
      }
      const recordatorio = recordatorioQueToca(pagoPendiente, ahora)
      if (!recordatorio || yaLoRecibio(enviados, documento, recordatorio)) continue
      const correo = CORREOS[recordatorio](
        egresadoConDocumento(egresados, documento),
        convocatoriaEnPalabras(convocatoria, zonaHoraria),
        urlDeLaApp,
      )
      // Un candado por correo: quien usa la app a esa hora no espera a que salgan todos.
      conElCandado(() => {
        // Mientras salían los demás, el egresado pudo subir su comprobante, u otra ejecución
        // pudo enviarle el suyo.
        if (documentosConPago(comprobantes, validaciones).has(documento)) return
        if (yaLoRecibio(leerRecordatoriosEnviados(recordatorios), documento, recordatorio)) return
        const susFilas = (titulos: readonly unknown[]) => [
          filaDelRecordatorio(titulos, { documento, recordatorio, fecha: ahora }),
        ]
        anotarYEnviar(recordatorios, susFilas, correo)
      })
    } catch (error) {
      fallas += 1
      console.error(
        `No se pudo enviar el recordatorio de pago de la fila ${indice + PRIMERA_FILA_CON_DATOS} de "Preinscripciones".`,
        sinDirecciones(String(error)),
      )
    }
  }
  if (fallas > 0) throw new Error(`Recordatorios que no salieron: ${fallas}.`)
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

// Los inscritos y quienes esperan que Pagos revise su última captura.
function documentosConPago(comprobantes: Pestana, validaciones: Pestana): Set<string> {
  const { revisadas, inscritos } = leerValidaciones(validaciones)
  return new Set([...inscritos.keys(), ...comprobantesEnRevision(comprobantes, revisadas).keys()])
}

function yaLoRecibio(
  enviados: readonly RecordatorioAnotado[],
  documento: string,
  recordatorio: Recordatorio,
): boolean {
  return enviados.some(
    (enviado) => enviado.documento === documento && enviado.recordatorio === recordatorio,
  )
}
