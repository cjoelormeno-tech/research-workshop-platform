// El correo de captura no válida (borrador B4, aprobado por Joel el 19/12, P22): Pagos no
// pudo validar la captura del pago, y el egresado sube otra.
import {
  BOTON_DE_WHATSAPP,
  botonDelCorreo,
  correoConParrafos,
  ENLACE_DE_WHATSAPP,
} from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

const ASUNTO = 'Necesitamos que vuelvas a subir tu comprobante'
const TEXTO_DEL_BOTON = 'Subir otro comprobante'

// motivo es el que eligió el asistente (P21), o el que escribió con "Otro".
// urlDeLaApp es la dirección de la app, donde el egresado sube la captura (H10).
export function correoDeCapturaNoValida(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  { cierreDeInscripciones }: Pick<FechasEnPalabras, 'cierreDeInscripciones'>,
  motivo: string,
  urlDeLaApp: string,
): Correo {
  const boton = botonDelCorreo(urlDeLaApp, TEXTO_DEL_BOTON)
  return correoConParrafos({
    to: correoPersonal,
    subject: ASUNTO,
    parrafos: [
      `Hola, ${nombres}: revisamos tu comprobante y no pudimos validarlo por este motivo: ${motivo}.`,
      `Sube un nuevo comprobante hasta el ${cierreDeInscripciones} con este botón:`,
    ],
    htmlFinal: [boton, '<p>Si tienes dudas, escríbenos por WhatsApp.</p>', BOTON_DE_WHATSAPP],
    textoFinal: [
      `${TEXTO_DEL_BOTON}: ${urlDeLaApp}`,
      'Si tienes dudas, escríbenos por WhatsApp.',
      `WhatsApp: ${ENLACE_DE_WHATSAPP}`,
    ],
  })
}
