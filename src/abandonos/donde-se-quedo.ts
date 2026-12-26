// H13: los pasos en que un egresado se puede quedar a medias, y desde cuándo.

// Las fechas de lo que hizo el egresado, y de lo que hizo Pagos con su caso. Lo que falta es
// lo que aún no pasó.
export type Rastro = {
  readonly ingreso?: Date | undefined
  readonly aceptacion?: Date | undefined
  readonly documentoDeIdentidad?: Date | undefined
  readonly firma?: Date | undefined
  readonly estaPreinscrito?: boolean
  // El vigente.
  readonly recibo?: Date | undefined
  // Cuándo marcó Pagos "no válida" su última captura.
  readonly rechazo?: Date | undefined
  // Subió una captura que Pagos aún no revisa.
  readonly estaEnRevision?: boolean
  readonly estaInscrito?: boolean
  // Cuándo marcó Pagos su deuda, si aún no la regulariza.
  readonly deuda?: Date | undefined
}

export type PasoPendiente = {
  readonly paso: string
  readonly desde: Date
}

// undefined si no le toca nada a él: ya está inscrito o espera a Pagos.
export function dondeSeQuedo({
  ingreso,
  aceptacion,
  documentoDeIdentidad,
  firma,
  estaPreinscrito,
  recibo,
  rechazo,
  estaEnRevision,
  estaInscrito,
  deuda,
}: Rastro): PasoPendiente | undefined {
  if (estaInscrito || estaEnRevision) return undefined
  // La app no deja entrar a quien tiene deuda: ese es su paso, haya llegado hasta donde haya
  // llegado.
  if (deuda) return { paso: 'Regularizar su deuda con la USMP', desde: deuda }
  // Pagos puede reemplazar el recibo tras una captura no válida: ahí vuelve a empezar el pago.
  const tieneReciboNuevo = recibo && rechazo && recibo > rechazo
  if (rechazo && !tieneReciboNuevo) {
    return { paso: 'Subir otra captura de su pago', desde: rechazo }
  }
  if (recibo) return { paso: 'Pagar y subir su comprobante', desde: recibo }
  if (estaPreinscrito) return undefined
  if (documentoDeIdentidad && firma) {
    const elSegundo = documentoDeIdentidad > firma ? documentoDeIdentidad : firma
    return { paso: 'Confirmar su preinscripción', desde: elSegundo }
  }
  if (aceptacion) return { paso: 'Subir su documento de identidad y su firma', desde: aceptacion }
  if (ingreso) return { paso: 'Confirmar sus datos y aceptar la declaración jurada', desde: ingreso }
  return undefined
}
