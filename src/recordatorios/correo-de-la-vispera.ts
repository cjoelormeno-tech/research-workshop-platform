// El recordatorio de pago de la víspera del cierre, T2.2 (borrador B7, aprobado por Joel el
// 19/12, P35).
import { botonYAyudaPorWhatsApp, correoConParrafos } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

const ASUNTO = 'Mañana vence el plazo para pagar tu taller'

// urlDeLaApp es la dirección de la app, donde el egresado sube su comprobante (H10).
export function correoDeLaVispera(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  { cierreDeInscripciones, anulacionDeRecibos }: FechasEnPalabras,
  urlDeLaApp: string,
): Correo {
  return correoConParrafos({
    to: correoPersonal,
    subject: ASUNTO,
    parrafos: [
      `Hola, ${nombres}: mañana, ${cierreDeInscripciones}, vence el plazo para pagar tu recibo ` +
        'y subir tu comprobante.',
      `Si no lo haces, tu preinscripción se anulará el ${anulacionDeRecibos}.`,
    ],
    ...botonYAyudaPorWhatsApp(urlDeLaApp, 'Subir mi comprobante'),
  })
}
