// El correo T1 (borrador B1, aprobado por Joel el 19/12): confirma la preinscripción al
// egresado y le dice que el recibo llega en un día hábil.
import { correoConParrafos } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { COSTO_DEL_TALLER } from './costo-del-taller.ts'

const ASUNTO = 'Confirmamos tu preinscripción al Taller Trabajo de Investigación'
// El único canal de atención es WhatsApp: el mismo número de la landing.
const ENLACE_DE_WHATSAPP = 'https://wa.me/51963896895'
const BOTON_DE_WHATSAPP =
  `<p><a href="${ENLACE_DE_WHATSAPP}" style="display:inline-block;padding:10px 18px;` +
  'background:#25d366;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold">' +
  'Escríbenos por WhatsApp</a></p>'

// cierreDeInscripciones va en palabras ("miércoles 3 de febrero de 2027"), de BD_Calendario.
export function correoDeConfirmacion(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  cierreDeInscripciones: string,
): Correo {
  return correoConParrafos({
    to: correoPersonal,
    subject: ASUNTO,
    parrafos: [
      `Hola, ${nombres}: recibimos tu documentación y tu preinscripción está confirmada.`,
      `En un plazo máximo de 1 día hábil te enviaremos a este correo tu recibo de pago por ${COSTO_DEL_TALLER}.`,
      `Tienes hasta el ${cierreDeInscripciones} para pagar y subir tu comprobante en la app.`,
      'Si tienes dudas, escríbenos por WhatsApp.',
    ],
    htmlFinal: [BOTON_DE_WHATSAPP],
    textoFinal: [`WhatsApp: ${ENLACE_DE_WHATSAPP}`],
  })
}
