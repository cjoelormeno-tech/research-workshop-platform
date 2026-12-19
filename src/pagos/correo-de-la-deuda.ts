// El correo de la deuda (borrador B3, aprobado por Joel el 19/12, P18). La captura de SAP
// va adjunta. Joel (19/12, P16): quien regulariza su deuda antes del cierre sigue con su
// inscripción.
import { BOTON_DE_WHATSAPP, correoConParrafos, ENLACE_DE_WHATSAPP } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

const ASUNTO = 'Tu preinscripción está en pausa'

export function correoDeLaDeuda(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  { cierreDeInscripciones }: Pick<FechasEnPalabras, 'cierreDeInscripciones'>,
): Correo {
  return correoConParrafos({
    to: correoPersonal,
    subject: ASUNTO,
    parrafos: [
      `Hola, ${nombres}: al revisar tu preinscripción encontramos una deuda pendiente con la ` +
        'USMP; te adjuntamos el detalle.',
      'Para conocer el concepto, la mora y cómo regularizarla, escribe a pagos@usmpvirtual.edu.pe.',
      `Cuando la regularices, antes del ${cierreDeInscripciones}, te enviaremos tu recibo para ` +
        'que continúes con tu inscripción.',
    ],
    htmlFinal: ['<p>Para otras dudas, escríbenos por WhatsApp.</p>', BOTON_DE_WHATSAPP],
    textoFinal: ['Para otras dudas, escríbenos por WhatsApp.', `WhatsApp: ${ENLACE_DE_WHATSAPP}`],
  })
}
