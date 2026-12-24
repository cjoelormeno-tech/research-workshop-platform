// El aviso a Pagos de que un egresado confirmó su preinscripción y espera su recibo (H8).
// Joel (19/12, P3): lleva el nombre y el comprobante, sin el número de documento.
import { botonDelCorreo, correoConParrafos, TEXTO_DEL_BOTON_AL_PANEL } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import { nombreCompleto } from '../declaracion-jurada/declaracion-jurada.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import type { Comprobante } from './comprobante.ts'
import { COSTO_DEL_TALLER } from './costo-del-taller.ts'

// urlDelPanel: Joel (24/12, punto 1) quiere el botón al panel en todos los correos a Pagos.
export function avisoAPagos(
  egresado: Egresado,
  comprobante: Comprobante,
  correoDePagos: string,
  urlDelPanel: string,
): Correo {
  const nombre = nombreCompleto(egresado)
  return correoConParrafos({
    to: correoDePagos,
    subject: `Recibo por emitir: ${nombre}`,
    parrafos: [
      `${nombre} confirmó su preinscripción al Taller Trabajo de Investigación y espera su recibo de pago por ${COSTO_DEL_TALLER}.`,
      `Comprobante: ${comprobante.tipo}.`,
    ],
    htmlFinal: [botonDelCorreo(urlDelPanel, TEXTO_DEL_BOTON_AL_PANEL)],
    textoFinal: [`${TEXTO_DEL_BOTON_AL_PANEL}: ${urlDelPanel}`],
  })
}
