// El correo T1 (borrador B1, aprobado por Joel el 19/12): confirma la preinscripción al
// egresado y le dice que el recibo llega en un día hábil.
import { BOTON_DE_WHATSAPP, correoConParrafos, ENLACE_DE_WHATSAPP } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { COSTO_DEL_TALLER } from './costo-del-taller.ts'

const ASUNTO = 'Confirmamos tu preinscripción al Taller Trabajo de Investigación'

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
