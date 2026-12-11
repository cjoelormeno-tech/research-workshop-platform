export type Egresado = {
  readonly documento: string
  readonly fechaNacimiento: string
  readonly nombres: string
}

export type SolicitudDeIngreso = {
  readonly documento: string
  readonly fechaNacimiento: string
}

export type ResultadoDeIngreso = {
  readonly reconocido: boolean
}

export function reconocerEgresado(
  _egresados: readonly Egresado[],
  _solicitud: SolicitudDeIngreso,
): ResultadoDeIngreso {
  return { reconocido: false }
}
