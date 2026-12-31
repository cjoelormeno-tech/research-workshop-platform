// El recordatorio de pago del día del cierre, T2.3 (borrador B8, aprobado por Joel el 19/12,
// P35).
import { botonYAyudaPorWhatsApp, correoConParrafos } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

const ASUNTO = 'Hoy vence el plazo para pagar tu taller'

// No necesita las fechas: dice "hoy" y "mañana".
// urlDeLaApp es la dirección de la app, donde el egresado sube su comprobante (H10).
export function correoDelUltimoDia(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  _fechas: FechasEnPalabras,
  urlDeLaApp: string,
): Correo {
  return correoConParrafos({
    to: correoPersonal,
    subject: ASUNTO,
    parrafos: [
      `Hola, ${nombres}: hoy, hasta las 11:59 p. m., puedes pagar y subir tu comprobante.`,
      'Mañana se anulan las preinscripciones sin pago.',
    ],
    ...botonYAyudaPorWhatsApp(urlDeLaApp, 'Subir mi comprobante'),
  })
}
