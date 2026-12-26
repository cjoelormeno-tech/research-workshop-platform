// El primer recordatorio de pago, T2.1 (borrador B6, aprobado por Joel el 19/12, P35).
import { botonYAyudaPorWhatsApp, correoConParrafos } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { COSTO_DEL_TALLER } from '../preinscripcion/costo-del-taller.ts'

const ASUNTO = 'Tu pago del Taller Trabajo de Investigación está pendiente'

// urlDeLaApp es la dirección de la app, donde el egresado sube su comprobante (H10).
export function correoDelPrimerRecordatorio(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  { cierreDeInscripciones }: Pick<FechasEnPalabras, 'cierreDeInscripciones'>,
  urlDeLaApp: string,
): Correo {
  return correoConParrafos({
    to: correoPersonal,
    subject: ASUNTO,
    parrafos: [
      `Hola, ${nombres}: tu recibo de ${COSTO_DEL_TALLER} sigue pendiente de pago.`,
      `Puedes pagar hasta el ${cierreDeInscripciones} y subir tu comprobante con este botón:`,
    ],
    ...botonYAyudaPorWhatsApp(urlDeLaApp, 'Subir mi comprobante'),
  })
}
