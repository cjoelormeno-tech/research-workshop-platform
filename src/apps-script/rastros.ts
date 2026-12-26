// H13: lo que hizo cada egresado, y Pagos con su caso, según lo anotado en BD_Inscripciones.
import type { Rastro } from '../abandonos/donde-se-quedo.ts'
import { leerAceptaciones } from '../declaracion-jurada/declaraciones-juradas.ts'
import type { FechaDeUnDocumento } from '../hojas/hoja.ts'
import { leerFechasDeLasDeudas } from '../ingreso/deudas.ts'
import { leerIngresos } from '../ingreso/ingresos.ts'
import { comprobantesEnRevision } from '../pagos/comprobantes-de-pago.ts'
import { recibosVigentes } from '../pagos/recibos.ts'
import { leerValidaciones } from '../pagos/validaciones-de-pago.ts'
import { leerPreinscripciones } from '../preinscripcion/preinscripciones.ts'
import { leerSubidas } from '../subir-documentos/documentos-subidos.ts'
import {
  abrirComprobantesDePago,
  abrirDeudas,
  abrirIngresos,
  abrirPestana,
  abrirPreinscripciones,
  abrirRecibos,
  abrirValidacionesDePago,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
} from './compartido.ts'
import type { Propiedades } from './compartido.ts'
import { PESTANA_DECLARACIONES_JURADAS } from './paso-declaracion-jurada.ts'
import { PESTANA_DOCUMENTOS_SUBIDOS } from './paso-subir-documentos.ts'

// Por documento, el rastro de cada egresado que entró a la app. Lo que él hizo antes del
// inicio de la convocatoria no cuenta: en cada una vuelve a empezar.
export function leerRastros(propiedades: Propiedades, inicio: Date): Map<string, Rastro> {
  // La primera fecha de cada uno: quien vuelve a entrar y repite un paso no avanzó. Una fecha
  // dañada se queda: el paso se dio, aunque no se pueda leer cuándo.
  const porDocumento = (fechas: readonly FechaDeUnDocumento[]) =>
    new Map(
      fechas
        .filter(({ fecha }) => !(fecha < inicio))
        .map(({ documento, fecha }) => [documento, fecha] as const)
        .reverse(),
    )
  const abrir = (pestana: string) => abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, pestana)
  const ingresos = porDocumento(leerIngresos(abrirIngresos(propiedades)))
  const aceptaciones = porDocumento(leerAceptaciones(abrir(PESTANA_DECLARACIONES_JURADAS)))
  const documentosSubidos = abrir(PESTANA_DOCUMENTOS_SUBIDOS)
  const documentosDeIdentidad = porDocumento(leerSubidas(documentosSubidos, 'documentoDeIdentidad'))
  const firmas = porDocumento(leerSubidas(documentosSubidos, 'firma'))
  const preinscripciones = porDocumento(leerPreinscripciones(abrirPreinscripciones(propiedades)))
  const recibos = recibosVigentes(abrirRecibos(propiedades))
  const { revisadas, inscritos, rechazos } = leerValidaciones(abrirValidacionesDePago(propiedades))
  const enRevision = comprobantesEnRevision(abrirComprobantesDePago(propiedades), revisadas)
  const deudas = leerFechasDeLasDeudas(abrirDeudas(propiedades), (aviso) => console.warn(aviso))
  const documentos = [...ingresos.keys(), ...aceptaciones.keys(), ...preinscripciones.keys()]
  return new Map(
    documentos.map((documento) => [
      documento,
      {
        ingreso: ingresos.get(documento),
        aceptacion: aceptaciones.get(documento),
        documentoDeIdentidad: documentosDeIdentidad.get(documento),
        firma: firmas.get(documento),
        estaPreinscrito: preinscripciones.has(documento),
        recibo: recibos.get(documento)?.fecha,
        rechazo: rechazos.get(documento)?.fecha,
        estaEnRevision: enRevision.has(documento),
        estaInscrito: inscritos.has(documento),
        deuda: deudas.get(documento),
      },
    ]),
  )
}
