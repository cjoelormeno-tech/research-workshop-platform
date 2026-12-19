// El correo T1 (borrador B1, aprobado por Joel el 19/12): confirma la preinscripción al
// egresado y le dice que el recibo llega en un día hábil.
import { comoTexto } from '../html/como-texto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

// Joel (19/12, P4): los correos salen de la cuenta dueña de la app con este nombre.
const REMITENTE = 'Taller Trabajo de Investigación – USMP Virtual'
const ASUNTO = 'Confirmamos tu preinscripción al Taller Trabajo de Investigación'

// Como lo recibe MailApp.sendEmail(mensaje). body es el mismo texto, para los programas de
// correo que no muestran HTML.
export type Correo = {
  readonly to: string
  readonly name: string
  readonly subject: string
  readonly htmlBody: string
  readonly body: string
}

// cierreDeInscripciones va en palabras ("miércoles 3 de febrero de 2027"), de BD_Calendario.
export function correoDeConfirmacion(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  cierreDeInscripciones: string,
): Correo {
  const parrafos = [
    `Hola, ${nombres}: recibimos tu documentación y tu preinscripción está confirmada.`,
    'En un plazo máximo de 1 día hábil te enviaremos a este correo tu recibo de pago por S/ 4,600.',
    `Tienes hasta el ${cierreDeInscripciones} para pagar y subir tu comprobante en la app.`,
  ]
  return {
    to: correoPersonal,
    name: REMITENTE,
    subject: ASUNTO,
    htmlBody: parrafos.map((parrafo) => `<p>${comoTexto(parrafo)}</p>`).join('\n'),
    body: parrafos.join('\n\n'),
  }
}
