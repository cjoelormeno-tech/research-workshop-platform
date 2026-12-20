// El aviso a Pagos de que un egresado subió la captura de su pago (H10). Como el aviso de
// H8, lleva el nombre y no el número de documento.
import { correoConParrafos } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import { nombreCompleto } from '../declaracion-jurada/declaracion-jurada.ts'
import { comoTexto } from '../html/como-texto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

const TEXTO_DEL_BOTON = 'Abrir el panel de pagos'

export function avisoDelComprobanteDePago(
  egresado: Egresado,
  numeroDeRecibo: string,
  correoDePagos: string,
  urlDelPanel: string,
): Correo {
  const nombre = nombreCompleto(egresado)
  const boton =
    `<p><a href="${comoTexto(urlDelPanel)}" style="display:inline-block;padding:10px 18px;` +
    'background:#bc1714;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold">' +
    `${TEXTO_DEL_BOTON}</a></p>`
  return correoConParrafos({
    to: correoDePagos,
    subject: `Comprobante por validar: ${nombre}`,
    parrafos: [
      // Joel (19/12, P20): Pagos lo valida en un plazo máximo de 1 día hábil.
      `${nombre} subió la captura del pago de su recibo ${numeroDeRecibo}. Valídala en el ` +
        'panel de pagos en un plazo máximo de 1 día hábil.',
    ],
    htmlFinal: [boton],
    textoFinal: [`${TEXTO_DEL_BOTON}: ${urlDelPanel}`],
  })
}
