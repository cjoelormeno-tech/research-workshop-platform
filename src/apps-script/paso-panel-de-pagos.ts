// H9: el panel de pagos. Solo entran las cuentas de la propiedad CUENTAS_DE_PAGOS.
import { diaMesYAnio } from '../calendario/fecha-en-palabras.ts'
import { nombreCompleto } from '../declaracion-jurada/declaracion-jurada.ts'
import { documentosConRecibo, filaDelRecibo } from '../pagos/recibos.ts'
import type { Comprobante } from '../preinscripcion/comprobante.ts'
import { leerPreinscripciones } from '../preinscripcion/preinscripciones.ts'
import {
  abrirDatosActualizados,
  abrirPestana,
  abrirPreinscripciones,
  leerEgresadosAlDia,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
  ZONA_HORARIA_DE_LIMA,
} from './compartido.ts'
import type { Propiedades } from './compartido.ts'
import { abrirCarpetaPrivada } from './paso-subir-documentos.ts'

// Joel (19/12, P2): los dos asistentes entran con la cuenta de Pagos, y Joel para
// supervisar. Las cuentas van en la propiedad, separadas por comas, no en el repositorio.
const PROPIEDAD_CUENTAS_DE_PAGOS = 'CUENTAS_DE_PAGOS'
const PESTANA_RECIBOS = 'Recibos'

const SIN_ACCESO = { autorizado: false, mensaje: 'Sin acceso' } as const

type Pendiente = {
  readonly documento: string
  readonly nombre: string
  readonly preinscritoEl: string
  readonly comprobante: Comprobante
}

type Panel = typeof SIN_ACCESO | { readonly autorizado: true; readonly pendientes: Pendiente[] }

export function abrirPanelDePagos(): Panel {
  const propiedades = PropertiesService.getScriptProperties()
  if (!esCuentaDePagos(propiedades)) return SIN_ACCESO
  return { autorizado: true, pendientes: pendientesDeRecibo(propiedades) }
}

type SolicitudDeRecibo = {
  readonly documento: string
  readonly numeroDeRecibo: string
  // El recibo en base64.
  readonly contenido: string
}

// El asistente sube el recibo que emitió en SAP: va a la carpeta privada con un nombre sin
// datos personales, y la pestaña Recibos lo une con el egresado.
export function subirRecibo(datos: SolicitudDeRecibo): { subido: boolean; mensaje: string } {
  const propiedades = PropertiesService.getScriptProperties()
  if (!esCuentaDePagos(propiedades)) return { subido: false, mensaje: SIN_ACCESO.mensaje }
  const { documento, numeroDeRecibo, contenido } = datos
  const bytes = Utilities.base64Decode(contenido)
  const nombre = `recibo-${Utilities.getUuid()}.pdf`
  const archivo = abrirCarpetaPrivada(propiedades).createFile(
    Utilities.newBlob(bytes, 'application/pdf', nombre),
  )
  const recibos = abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_RECIBOS)
  const [titulos = []] = recibos.getDataRange().getValues()
  recibos.appendRow(filaDelRecibo(titulos, documento, numeroDeRecibo, archivo.getId()))
  return { subido: true, mensaje: 'El recibo quedó emitido.' }
}

// La cuenta de Google con que entró la persona. Apps Script la entrega vacía si no es del
// mismo dominio que la cuenta dueña: vacía nunca entra, aunque la propiedad falte.
function esCuentaDePagos(propiedades: Propiedades): boolean {
  const cuenta = Session.getActiveUser().getEmail().trim().toLowerCase()
  if (cuenta === '') return false
  const autorizadas = (propiedades.getProperty(PROPIEDAD_CUENTAS_DE_PAGOS) ?? '')
    .split(',')
    .map((autorizada) => autorizada.trim().toLowerCase())
  return autorizadas.includes(cuenta)
}

// Los preinscritos sin recibo, del más antiguo al más reciente.
function pendientesDeRecibo(propiedades: Propiedades): Pendiente[] {
  const conRecibo = documentosConRecibo(
    abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_RECIBOS),
  )
  const egresados = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades))
  return leerPreinscripciones(abrirPreinscripciones(propiedades))
    .filter((preinscripcion) => !conRecibo.has(preinscripcion.documento))
    .sort((una, otra) => una.fecha.getTime() - otra.fecha.getTime())
    .map((preinscripcion) => {
      const egresado = egresados.find((candidato) => candidato.documento === preinscripcion.documento)
      return {
        documento: preinscripcion.documento,
        nombre: egresado ? nombreCompleto(egresado) : '',
        preinscritoEl: diaMesYAnio(preinscripcion.fecha, ZONA_HORARIA_DE_LIMA),
        comprobante: preinscripcion.comprobante,
      }
    })
}
