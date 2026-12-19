// El correo T1 (borrador B1, aprobado por Joel el 19/12): confirma la preinscripción al
// egresado y le dice que el recibo llega en un día hábil.
import type { Correo } from '../correos/correo.ts'
import { comoTexto } from '../html/como-texto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

// Joel (19/12, P4): los correos salen de la cuenta dueña de la app con este nombre.
const REMITENTE = 'Taller Trabajo de Investigación – USMP Virtual'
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
  const parrafos = [
    `Hola, ${nombres}: recibimos tu documentación y tu preinscripción está confirmada.`,
    'En un plazo máximo de 1 día hábil te enviaremos a este correo tu recibo de pago por S/ 4,600.',
    `Tienes hasta el ${cierreDeInscripciones} para pagar y subir tu comprobante en la app.`,
    'Si tienes dudas, escríbenos por WhatsApp.',
  ]
  return {
    to: correoPersonal,
    name: REMITENTE,
    subject: ASUNTO,
    htmlBody: [...parrafos.map((parrafo) => `<p>${comoTexto(parrafo)}</p>`), BOTON_DE_WHATSAPP].join(
      '\n',
    ),
    body: [...parrafos, `WhatsApp: ${ENLACE_DE_WHATSAPP}`].join('\n\n'),
  }
}
