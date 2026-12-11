export type Egresado = {
  readonly documento: string
  readonly fechaNacimiento: string
  readonly nombres: string
}

export type SolicitudDeIngreso = {
  readonly documento: string
  readonly fechaNacimiento: string
}

export type ResultadoDeIngreso =
  | { readonly reconocido: true; readonly mensaje: string }
  | { readonly reconocido: false }

export function reconocerEgresado(
  egresados: readonly Egresado[],
  solicitud: SolicitudDeIngreso,
): ResultadoDeIngreso {
  const egresado = egresados.find(
    (candidato) =>
      candidato.documento === solicitud.documento &&
      candidato.fechaNacimiento === solicitud.fechaNacimiento,
  )
  if (!egresado) return { reconocido: false }
  return { reconocido: true, mensaje: 'Bienvenido(a), Egresada de Prueba' }
}
