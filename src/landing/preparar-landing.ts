// Prepara la landing para publicarla: pone la dirección de la app de inscripción,
// que se conoce recién cuando la app se publica, en lugar del marcador.
const MARCADOR_DE_LA_DIRECCION = '{{DIRECCION_DE_LA_APP}}'

export function prepararLanding(html: string, direccionDeLaApp: string): string {
  return html.replaceAll(MARCADOR_DE_LA_DIRECCION, direccionDeLaApp)
}
