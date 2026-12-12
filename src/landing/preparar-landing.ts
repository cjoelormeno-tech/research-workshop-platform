// Prepara la landing para publicarla: pone la dirección de la app de inscripción,
// que se conoce recién cuando la app se publica, en lugar del marcador.
const MARCADOR_DE_LA_DIRECCION = '{{DIRECCION_DE_LA_APP}}'
// La forma general de una app web de Apps Script publicada, que abre sin cuenta de Google.
const DIRECCION_DE_APP_WEB = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/

export function prepararLanding(html: string, direccionDeLaApp: string): string {
  if (!DIRECCION_DE_APP_WEB.test(direccionDeLaApp)) {
    throw new Error(
      'La dirección de la app debe ser la de la app web publicada en Apps Script, con la ' +
        'forma https://script.google.com/macros/s/.../exec',
    )
  }
  return html.replaceAll(MARCADOR_DE_LA_DIRECCION, direccionDeLaApp)
}
