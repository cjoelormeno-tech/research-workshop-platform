// El comprobante de pago que elige el egresado al pedir su recibo (H8; Joel, 19/12, P11):
// boleta, o factura a nombre de una empresa.
export type Comprobante =
  | { readonly tipo: 'boleta' }
  | {
      readonly tipo: 'factura'
      readonly ruc: string
      readonly razonSocial: string
      readonly direccionFiscal: string
    }

// Lo que escribió el egresado en la página. Con boleta, los datos de la factura no cuentan.
export type SolicitudDeComprobante = {
  readonly comprobante: string
  readonly ruc?: string
  readonly razonSocial?: string
  readonly direccionFiscal?: string
}

export type RevisionDelComprobante =
  | { readonly valido: true; readonly comprobante: Comprobante }
  | { readonly valido: false; readonly mensaje: string }

const RUC_DE_11_DIGITOS = /^\d{11}$/
// Van a la hoja que revisa Pagos: un texto que empieza con "=", "+", "-" o "@" la hoja lo
// puede tomar como fórmula. Una razón social o una dirección empieza con letra o número.
const EMPIEZA_CON_LETRA_O_NUMERO = /^[\p{L}\p{N}]/u

export function revisarComprobante(solicitud: SolicitudDeComprobante): RevisionDelComprobante {
  if (solicitud.comprobante !== 'factura') return { valido: true, comprobante: { tipo: 'boleta' } }
  const ruc = (solicitud.ruc ?? '').trim()
  const razonSocial = (solicitud.razonSocial ?? '').trim()
  const direccionFiscal = (solicitud.direccionFiscal ?? '').trim()
  if (!RUC_DE_11_DIGITOS.test(ruc)) {
    return { valido: false, mensaje: 'Escribe el RUC de la empresa: son 11 dígitos.' }
  }
  if (razonSocial === '') return { valido: false, mensaje: 'Escribe la razón social de la empresa.' }
  if (!EMPIEZA_CON_LETRA_O_NUMERO.test(razonSocial)) {
    return {
      valido: false,
      mensaje: 'Escribe la razón social de la empresa: empieza con una letra o un número.',
    }
  }
  if (direccionFiscal === '') {
    return { valido: false, mensaje: 'Escribe la dirección fiscal de la empresa.' }
  }
  if (!EMPIEZA_CON_LETRA_O_NUMERO.test(direccionFiscal)) {
    return {
      valido: false,
      mensaje: 'Escribe la dirección fiscal de la empresa: empieza con una letra o un número.',
    }
  }
  return { valido: true, comprobante: { tipo: 'factura', ruc, razonSocial, direccionFiscal } }
}
