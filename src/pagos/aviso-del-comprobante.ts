// El aviso a Pagos de que un egresado subió la captura de su pago (H10). Como el aviso de
// H8, lleva el nombre y no el número de documento.
import { botonAlPanel, correoConParrafos } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import { nombreCompleto } from '../declaracion-jurada/declaracion-jurada.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

export function avisoDelComprobanteDePago(
  egresado: Egresado,
  numeroDeRecibo: string,
  correoDePagos: string,
  urlDelPanel: string,
): Correo {
  const nombre = nombreCompleto(egresado)
  return correoConParrafos({
    to: correoDePagos,
    subject: `Comprobante por validar: ${nombre}`,
    parrafos: [
      // Joel (19/12, P20): Pagos lo valida en un plazo máximo de 1 día hábil.
      `${nombre} subió la captura del pago de su recibo ${numeroDeRecibo}. Valídala en el ` +
        'panel de pagos en un plazo máximo de 1 día hábil.',
    ],
    ...botonAlPanel(urlDelPanel),
  })
}
