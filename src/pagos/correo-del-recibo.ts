// El correo del recibo (borrador B2, aprobado por Joel el 19/12, P15), con las formas de
// pago de P10. El recibo y la guía de pagos van adjuntos.
import { BOTON_DE_WHATSAPP, correoConParrafos, ENLACE_DE_WHATSAPP } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { comoTexto } from '../html/como-texto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { COSTO_DEL_TALLER } from '../preinscripcion/costo-del-taller.ts'

const ASUNTO = 'Tu recibo de pago del Taller Trabajo de Investigación'

// urlDeLaApp es la dirección de la app, donde el egresado sube su comprobante (H10).
// reemplazaAlAnterior: Pagos reemplazó un recibo que salió mal (Joel, 19/12, P13).
export function correoDelRecibo(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  { cierreDeInscripciones, anulacionDeRecibos }: FechasEnPalabras,
  urlDeLaApp: string,
  reemplazaAlAnterior: boolean,
): Correo {
  const botonParaSubir =
    `<p><a href="${comoTexto(urlDeLaApp)}" style="display:inline-block;padding:10px 18px;` +
    'background:#bc1714;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold">' +
    'Subir mi comprobante</a></p>'
  return correoConParrafos({
    to: correoPersonal,
    subject: ASUNTO,
    parrafos: [
      `Hola, ${nombres}: te enviamos adjunto tu recibo de pago por ${COSTO_DEL_TALLER}.`,
      ...(reemplazaAlAnterior ? ['Este recibo reemplaza al anterior.'] : []),
      'Puedes pagarlo en agencias bancarias, agentes, banca móvil o banca por internet de ' +
        'diversos bancos. También te adjuntamos la guía de pagos de USMP Virtual.',
      `Si no recibimos tu comprobante a tiempo, tu preinscripción se anulará el ${anulacionDeRecibos}.`,
      `Paga hasta el ${cierreDeInscripciones} y, después, sube tu comprobante (una captura en ` +
        'PNG o JPG de la operación exitosa) con este botón:',
    ],
    htmlFinal: [botonParaSubir, '<p>Si tienes dudas, escríbenos por WhatsApp.</p>', BOTON_DE_WHATSAPP],
    textoFinal: [
      `Subir mi comprobante: ${urlDeLaApp}`,
      'Si tienes dudas, escríbenos por WhatsApp.',
      `WhatsApp: ${ENLACE_DE_WHATSAPP}`,
    ],
  })
}
