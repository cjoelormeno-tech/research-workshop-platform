// Lo que comparten los correos de la app (B1 a B9).
import { comoTexto } from '../html/como-texto.ts'

// Joel (19/12, P4): los correos salen de la cuenta dueña de la app con este nombre.
const REMITENTE = 'Taller Trabajo de Investigación – USMP Virtual'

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
