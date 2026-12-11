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
  readonly mensaje: string
}

// El mismo mensaje para un documento inexistente y para una fecha equivocada:
// así nadie puede averiguar si un documento está registrado.
const MENSAJE_NO_ENCONTRADO =
  'No encontramos tus datos. Revisa tu documento y tu fecha de nacimiento, o escríbenos por WhatsApp'

export function reconocerEgresado(
  egresados: readonly Egresado[],
  solicitud: SolicitudDeIngreso,
): ResultadoDeIngreso {
  const documento = normalizarDocumento(solicitud.documento)
  const egresado = egresados.find(
    (candidato) =>
      candidato.documento === documento && candidato.fechaNacimiento === solicitud.fechaNacimiento,
  )
  if (!egresado) return { reconocido: false, mensaje: MENSAJE_NO_ENCONTRADO }
  return { reconocido: true, mensaje: 'Bienvenido(a), Egresada de Prueba' }
}

function normalizarDocumento(documento: string): string {
  return documento.replace(/[\s.-]/g, '').toUpperCase()
}
