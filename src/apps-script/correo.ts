// Envía los correos de la app desde la cuenta dueña (Joel, 19/12, P4), con la firma y el
// logo de USMP Virtual.
import { CLAVE_DEL_LOGO, conFirma } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'

// El logo rojo es un PNG en el Drive de la cuenta dueña. Va dentro del correo y no como
// enlace a internet: así se ve aunque el programa de correo bloquee las imágenes externas.
const PROPIEDAD_ID_LOGO_CORREO = 'ID_LOGO_CORREO'

export function enviarCorreo(correo: Correo): void {
  const logo = leerElLogo()
  if (logo === null) {
    MailApp.sendEmail(conFirma(correo, false))
    return
  }
  MailApp.sendEmail({ ...conFirma(correo, true), inlineImages: { [CLAVE_DEL_LOGO]: logo } })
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
