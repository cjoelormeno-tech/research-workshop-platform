// Envía los correos de la app desde la cuenta dueña (Joel, 19/12, P4), con la firma y el
// logo de USMP Virtual.
import { CLAVE_DEL_LOGO, conFirma } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'

// El logo rojo es un PNG en el Drive de la cuenta dueña. Va dentro del correo y no como
// enlace a internet: así se ve aunque el programa de correo bloquee las imágenes externas.
const PROPIEDAD_ID_LOGO_CORREO = 'ID_LOGO_CORREO'

// adjuntos son los archivos que van con el correo (H9: el recibo y la guía de pagos).
export function enviarCorreo(correo: Correo, adjuntos: GoogleAppsScript.Base.Blob[] = []): void {
  const conAdjuntos = adjuntos.length > 0 ? { attachments: adjuntos } : {}
  const logo = leerElLogo()
  if (logo === null) {
    MailApp.sendEmail({ ...conFirma(correo, false), ...conAdjuntos })
    return
  }
  MailApp.sendEmail({
    ...conFirma(correo, true),
    inlineImages: { [CLAVE_DEL_LOGO]: logo },
    ...conAdjuntos,
  })
}

// MailApp pone la dirección en algunos mensajes de error ("Invalid email: ..."): el registro
// no lleva datos personales.
const DIRECCION_DE_CORREO = /[^\s@]+@[^\s@]+/g

export function sinDirecciones(texto: string): string {
  return texto.replace(DIRECCION_DE_CORREO, '[correo]')
}

// El logo, o null si falta la propiedad o no se puede leer de Drive (y lo registra): el
// correo sale igual, sin el logo.
function leerElLogo(): GoogleAppsScript.Base.Blob | null {
  const idDelLogo = PropertiesService.getScriptProperties().getProperty(PROPIEDAD_ID_LOGO_CORREO)
  if (!idDelLogo) {
    console.warn(`Falta la propiedad del script ${PROPIEDAD_ID_LOGO_CORREO}: el correo salió sin el logo.`)
    return null
  }
  try {
    return DriveApp.getFileById(idDelLogo).getBlob()
  } catch (error) {
    console.error(
      `No se pudo leer el logo de la propiedad ${PROPIEDAD_ID_LOGO_CORREO}: el correo salió sin el logo.`,
      String(error),
    )
    return null
  }
}
