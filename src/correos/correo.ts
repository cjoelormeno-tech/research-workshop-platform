// Lo que comparten los correos de la app (B1 a B9).
import { comoTexto } from '../html/como-texto.ts'

// Joel (19/12, P4): los correos salen de la cuenta dueña de la app con este nombre.
const REMITENTE = 'Taller Trabajo de Investigación – USMP Virtual'
// El único canal de atención es WhatsApp: el mismo número de la landing.
export const ENLACE_DE_WHATSAPP = 'https://wa.me/51963896895'
export const BOTON_DE_WHATSAPP =
  `<p><a href="${ENLACE_DE_WHATSAPP}" style="display:inline-block;padding:10px 18px;` +
  'background:#25d366;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold">' +
  'Escríbenos por WhatsApp</a></p>'

const TEXTO_DEL_BOTON_AL_PANEL = 'Abrir el panel de pagos'
const AYUDA_PARA_ABRIR_EL_PANEL =
  'Si el panel no abre o no te da acceso, suele ser porque hay varias cuentas de Google ' +
  'abiertas en el navegador: ábrelo en una ventana de incógnito e inicia sesión solo con la ' +
  'cuenta de Pagos.'

// El botón rojo de la marca que lleva a la app o al panel (H8 en adelante).
export function botonDelCorreo(url: string, texto: string): string {
  return (
    `<p><a href="${comoTexto(url)}" style="display:inline-block;padding:10px 18px;` +
    'background:#bc1714;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold">' +
    `${comoTexto(texto)}</a></p>`
  )
}

// Cómo terminan los correos que piden subir el comprobante (H9, H11 y H12): el botón a la
// app y la ayuda por WhatsApp.
export function botonYAyudaPorWhatsApp(url: string, texto: string) {
  return {
    htmlFinal: [
      botonDelCorreo(url, texto),
      '<p>Si tienes dudas, escríbenos por WhatsApp.</p>',
      BOTON_DE_WHATSAPP,
    ],
    textoFinal: [
      `${texto}: ${url}`,
      'Si tienes dudas, escríbenos por WhatsApp.',
      `WhatsApp: ${ENLACE_DE_WHATSAPP}`,
    ],
  }
}

// Cómo terminan los avisos a Pagos (H8 y H10): el botón al panel (Joel, 24/12, punto 1) y qué
// hacer si no abre. La pantalla de error es de Google, así que la ayuda va aquí (H20).
export function botonAlPanel(urlDelPanel: string) {
  return {
    htmlFinal: [
      botonDelCorreo(urlDelPanel, TEXTO_DEL_BOTON_AL_PANEL),
      `<p>${AYUDA_PARA_ABRIR_EL_PANEL}</p>`,
    ],
    textoFinal: [`${TEXTO_DEL_BOTON_AL_PANEL}: ${urlDelPanel}`, AYUDA_PARA_ABRIR_EL_PANEL],
  }
}

// Como lo recibe MailApp.sendEmail(mensaje). body es el mismo texto, para los programas de
// correo que no muestran HTML.
export type Correo = {
  readonly to: string
  readonly name: string
  readonly subject: string
  readonly htmlBody: string
  readonly body: string
}

// Un correo con párrafos de texto: en el HTML van escapados, y al final, si hay, el HTML
// ya armado (por ejemplo, un botón). En el texto sin HTML va textoFinal en su lugar.
export function correoConParrafos({
  to,
  subject,
  parrafos,
  htmlFinal = [],
  textoFinal = [],
}: {
  to: string
  subject: string
  parrafos: readonly string[]
  htmlFinal?: readonly string[]
  textoFinal?: readonly string[]
}): Correo {
  return {
    to,
    name: REMITENTE,
    subject,
    htmlBody: [...parrafos.map((parrafo) => `<p>${comoTexto(parrafo)}</p>`), ...htmlFinal].join(
      '\n',
    ),
    body: [...parrafos, ...textoFinal].join('\n\n'),
  }
}

// La clave del logo entre las imágenes que van dentro del correo (src="cid:logo").
export const CLAVE_DEL_LOGO = 'logo'
const ANCHO_DEL_LOGO_EN_PIXELES = 180

// Joel (19/12): todo correo termina con "Atentamente," y debajo el logo de USMP Virtual
// en rojo. En el texto sin HTML va el nombre del remitente en lugar del logo. Sin el logo
// (falta en el Drive), el correo sale igual.
export function conFirma(correo: Correo, conLogo: boolean): Correo {
  const logo = `<p><img src="cid:${CLAVE_DEL_LOGO}" alt="USMP Virtual" width="${ANCHO_DEL_LOGO_EN_PIXELES}"></p>`
  return {
    ...correo,
    htmlBody: [correo.htmlBody, '<p>Atentamente,</p>', ...(conLogo ? [logo] : [])].join('\n'),
    body: `${correo.body}\n\nAtentamente,\n${correo.name}`,
  }
}
