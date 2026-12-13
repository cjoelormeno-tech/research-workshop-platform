// H7: el egresado descarga su declaración jurada en PDF, con sus datos y su firma.
import { declaracionParaImprimir } from '../declaracion-jurada/declaracion-para-imprimir.ts'
import { archivoVigente } from '../subir-documentos/documentos-subidos.ts'
import {
  abrirDatosActualizados,
  abrirPestana,
  leerEgresadosAlDia,
  PROPIEDAD_ID_BD_INSCRIPCIONES,
} from './compartido.ts'
import { guardarEnLugarDelAnterior } from './paso-subir-documentos.ts'
import { documentoDeLaSesion } from './sesion.ts'

const PESTANA_DOCUMENTOS_SUBIDOS = 'Documentos subidos'
const TIPO_PDF = 'application/pdf'

type SolicitudDeDescarga = { readonly sesion: string }

// Arma la DJ con los datos del egresado y su firma vigente, la convierte en PDF y la
// guarda en la carpeta privada, en lugar de la anterior.
export function descargarDeclaracion(datos: unknown): void {
  const { sesion } = datos as SolicitudDeDescarga
  const documento = documentoDeLaSesion(sesion)
  if (documento === null) return
  const propiedades = PropertiesService.getScriptProperties()
  const egresado = leerEgresadosAlDia(propiedades, abrirDatosActualizados(propiedades)).find(
    (candidato) => candidato.documento === documento,
  )
  if (!egresado) throw new Error('No se encontró en BD_Egresados al egresado de la sesión.')
  const pestana = abrirPestana(propiedades, PROPIEDAD_ID_BD_INSCRIPCIONES, PESTANA_DOCUMENTOS_SUBIDOS)
  const idDeLaFirma = archivoVigente(pestana, documento, 'firma')
  if (idDeLaFirma === undefined) return
  const firma = DriveApp.getFileById(idDeLaFirma).getBlob()
  const html = declaracionParaImprimir({
    egresado,
    fecha: new Date(),
    firma: { tipo: firma.getContentType() ?? '', base64: Utilities.base64Encode(firma.getBytes()) },
  })
  const pdf = HtmlService.createHtmlOutput(html).getAs(TIPO_PDF)
  guardarEnLugarDelAnterior(documento, 'declaracionJurada', pdf.getBytes(), 'pdf')
}
