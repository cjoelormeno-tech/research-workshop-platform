// El PDF único de H7b (Joel, 14/12): la DJ firmada y después el documento de identidad, en
// la carpeta privada. Lo guardan la descarga de la DJ (H7) y la preinscripción (H8).
import {
  DocumentoIlegible,
  unirDeclaracionYDocumento,
} from '../declaracion-jurada/declaracion-con-documento.ts'
import type { DocumentoDeIdentidad } from '../declaracion-jurada/declaracion-con-documento.ts'
import { declaracionParaImprimir } from '../declaracion-jurada/declaracion-para-imprimir.ts'
import { medidasDeLaImagen } from '../declaracion-jurada/medidas-de-la-imagen.ts'
import type { MedidasDeLaImagen } from '../declaracion-jurada/medidas-de-la-imagen.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import poppinsNegrita from '../landing/fuentes/poppins-latin-700-normal.woff2'
import poppinsNormal from '../landing/fuentes/poppins-latin-400-normal.woff2'
import { estaPreinscrito } from '../preinscripcion/preinscripciones.ts'
import { revisarArchivo } from '../subir-documentos/revisar-archivo.ts'
import { abrirPreinscripciones } from './compartido.ts'
import { leerElLogo } from './correo.ts'
import { guardarEnLugarDelAnterior } from './paso-subir-documentos.ts'

const TIPO_PDF = 'application/pdf'

// Los archivos vigentes del egresado, por su ID en Drive.
export type ArchivosVigentes = {
  readonly idDeLaFirma: string
  readonly idDelDocumentoDeIdentidad: string
}

// Arma la DJ con los datos del egresado y la firma vigente, la guarda unida con el
// documento en lugar de la anterior y devuelve la DJ sola. null si el egresado llegó al
// tope de archivos en 24 horas y no se guardó. Ya preinscrito, la devuelve sin guardarla.
export async function guardarElPdfUnico(
  egresado: Egresado,
  { idDeLaFirma, idDelDocumentoDeIdentidad }: ArchivosVigentes,
): Promise<GoogleAppsScript.Byte[] | null> {
  const firma = DriveApp.getFileById(idDeLaFirma).getBlob()
  const logo = leerElLogo('la DJ')
  const html = declaracionParaImprimir({
    egresado,
    fecha: new Date(),
    firma: conSusMedidas(firma),
    ...(logo ? { logo: comoImagen(logo) } : {}),
    poppins: { normal: poppinsNormal, negrita: poppinsNegrita },
  })
  const declaracion = HtmlService.createHtmlOutput(html).getAs(TIPO_PDF).getBytes()
  // La carpeta guarda la DJ que se firmó al confirmar la preinscripción (H8): después ya no
  // se reemplaza, y el egresado descarga la suya igual.
  const propiedades = PropertiesService.getScriptProperties()
  if (estaPreinscrito(abrirPreinscripciones(propiedades), egresado.documento)) return declaracion
  const declaracionConDocumento = await conElDocumentoSiSePuede(declaracion, idDelDocumentoDeIdentidad)
  const guardado = guardarEnLugarDelAnterior(
    egresado.documento,
    'declaracionJurada',
    declaracionConDocumento,
    'pdf',
  )
  if (guardado === 'llegoAlTope') return null
  return declaracion
}

// Una imagen de Drive, para ponerla dentro de la DJ.
function comoImagen(
  blob: GoogleAppsScript.Base.Blob,
  bytes: GoogleAppsScript.Byte[] = blob.getBytes(),
): { tipo: string; base64: string } {
  return { tipo: blob.getContentType() ?? '', base64: Utilities.base64Encode(bytes) }
}

// La firma con sus medidas, para achicarla sin deformarla (H16). Puede pesar hasta 10 MB:
// sus bytes se leen una sola vez.
function conSusMedidas(blob: GoogleAppsScript.Base.Blob): ReturnType<typeof comoImagen> & {
  medidas?: MedidasDeLaImagen
} {
  const bytes = blob.getBytes()
  const medidas = medidasDeLaImagen(sinSigno(bytes))
  return { ...comoImagen(blob, bytes), ...(medidas ? { medidas } : {}) }
}

// La DJ con el documento de identidad. Si el documento no se puede leer (dañado, o un PDF
// con contraseña), la DJ sola: el egresado no tiene por qué quedarse sin su DJ, y el
// documento sigue en la carpeta tal como lo subió, para que el equipo lo revise.
async function conElDocumentoSiSePuede(
  declaracion: GoogleAppsScript.Byte[],
  idDelDocumentoDeIdentidad: string,
): Promise<GoogleAppsScript.Byte[]> {
  const documentoDeIdentidad = DriveApp.getFileById(idDelDocumentoDeIdentidad).getBlob().getBytes()
  try {
    return conSigno(
      await unirDeclaracionYDocumento(sinSigno(declaracion), paraUnir(documentoDeIdentidad)),
    )
  } catch (error) {
    if (!(error instanceof DocumentoIlegible)) throw error
    // El motivo es un texto fijo de la app y el archivo va por su ID en Drive: nunca el
    // número de documento ni el nombre.
    console.error(
      `Se guardó la DJ sin el documento de identidad, que no se pudo leer (${error.motivo}). Archivo:`,
      idDelDocumentoDeIdentidad,
    )
    return declaracion
  }
}

// El documento de identidad, con el formato que reconoció H6 por sus primeros bytes. Si
// alguien lo cambió a mano en Drive, puede que ya no sea ninguno de los tres.
function paraUnir(bytes: GoogleAppsScript.Byte[]): DocumentoDeIdentidad {
  const revision = revisarArchivo('documentoDeIdentidad', bytes)
  if (!revision.valido) throw new DocumentoIlegible('no es PDF, PNG ni JPG')
  return { formato: revision.formato, bytes: sinSigno(bytes) }
}

// Apps Script entrega y recibe los bytes con signo (de -128 a 127); pdf-lib, sin signo
// (de 0 a 255).
function sinSigno(bytes: GoogleAppsScript.Byte[]): Uint8Array {
  return Uint8Array.from(bytes, (byte) => byte & 0xff)
}

function conSigno(bytes: Uint8Array): GoogleAppsScript.Byte[] {
  return Array.from(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength))
}
