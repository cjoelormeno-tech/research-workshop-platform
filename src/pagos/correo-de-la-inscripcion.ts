// El correo al inscrito, T3 (borrador B5, que Joel ajustó el 19/12, P23): Pagos validó su
// pago y su inscripción quedó completa.
import { BOTON_DE_WHATSAPP, correoConParrafos, ENLACE_DE_WHATSAPP } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import type { AccesosACanvas } from './accesos-a-canvas.ts'
import type { FechasEnPalabras } from '../calendario/fecha-en-palabras.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'

const ASUNTO = 'Tu inscripción al Taller Trabajo de Investigación está completa'
// Joel (20/12, pregunta 38): el mismo enlace para todo el piloto.
const ENLACE_DE_CANVAS = 'https://usmp.instructure.com'
const AULA_VIRTUAL = 'El taller se lleva en el aula virtual Canvas:'

export function correoDeLaInscripcion(
  { nombres, correoPersonal }: Pick<Egresado, 'nombres' | 'correoPersonal'>,
  { inicioDelTaller }: Pick<FechasEnPalabras, 'inicioDelTaller'>,
  { usuario, contrasena }: AccesosACanvas,
): Correo {
  return correoConParrafos({
    to: correoPersonal,
    subject: ASUNTO,
    parrafos: [
      `Hola, ${nombres}: validamos tu pago y tu inscripción quedó completa.`,
      // Joel (19/12, P11): la boleta o factura la envía Pagos.
      'Recibirás tu comprobante de pago (boleta o factura) como máximo en 1 día hábil, desde ' +
        'el correo pagos@usmpvirtual.edu.pe.',
      'Próximos pasos:',
      `El taller empieza el ${inicioDelTaller}.`,
      // Joel (19/12, P43): los grupos se forman fuera del sistema.
      'El trabajo se hace en grupos de mínimo dos integrantes: los arma la coordinación o el ' +
        'docente en la primera semana.',
      // Joel (20/12, pregunta 38): de su fila en la pestaña "Accesos".
      'Tus datos para entrar a Canvas:',
      `Usuario: ${usuario}`,
      `Contraseña: ${contrasena}`,
    ],
    htmlFinal: [
      `<p>${AULA_VIRTUAL} <a href="${ENLACE_DE_CANVAS}">${ENLACE_DE_CANVAS}</a></p>`,
      '<p>Si tienes dudas, escríbenos por WhatsApp.</p>',
      BOTON_DE_WHATSAPP,
    ],
    textoFinal: [
      `${AULA_VIRTUAL} ${ENLACE_DE_CANVAS}`,
      'Si tienes dudas, escríbenos por WhatsApp.',
      `WhatsApp: ${ENLACE_DE_WHATSAPP}`,
    ],
  })
}
