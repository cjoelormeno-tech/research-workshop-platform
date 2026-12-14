// El PDF único que guarda la USMP (H7b, Joel, 14/12): la DJ firmada y, en la hoja que
// sigue, el documento de identidad del egresado por ambas caras.
import { PDFDocument } from 'pdf-lib'

import type { Formato } from '../subir-documentos/revisar-archivo.ts'

// El documento de identidad tal como lo subió el egresado (H6).
export type DocumentoDeIdentidad = { readonly formato: Formato; readonly bytes: Uint8Array }

export async function unirDeclaracionYDocumento(
  declaracion: Uint8Array,
  documento: DocumentoDeIdentidad,
): Promise<Uint8Array> {
  const unido = await PDFDocument.load(declaracion)
  // Las hojas del documento, del tamaño de las de la DJ.
  const { width, height } = unido.getPage(0).getSize()
  const [pagina] = await unido.embedPdf(documento.bytes)
  if (pagina) unido.addPage([width, height]).drawPage(pagina)
  return unido.save()
}
