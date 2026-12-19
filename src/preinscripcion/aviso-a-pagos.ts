// El aviso a Pagos de que un egresado confirmó su preinscripción y espera su recibo (H8).
// Joel (19/12, P3): lleva el nombre y el comprobante, sin el número de documento.
import type { Correo } from '../correos/correo.ts'
import { nombreCompleto } from '../declaracion-jurada/declaracion-jurada.ts'
import { comoTexto } from '../html/como-texto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import type { Comprobante } from './comprobante.ts'

const REMITENTE = 'Taller Trabajo de Investigación – USMP Virtual'

export function avisoAPagos(egresado: Egresado, comprobante: Comprobante, correoDePagos: string): Correo {
  const nombre = nombreCompleto(egresado)
  const parrafos = [
    `${nombre} confirmó su preinscripción al Taller Trabajo de Investigación y espera su recibo de pago por S/ 4,600.`,
    `Comprobante: ${comprobante.tipo}.`,
  ]
  return {
    to: correoDePagos,
    name: REMITENTE,
    subject: `Recibo por emitir: ${nombre}`,
    htmlBody: parrafos.map((parrafo) => `<p>${comoTexto(parrafo)}</p>`).join('\n'),
    body: parrafos.join('\n\n'),
  }
}
