// El resumen diario de abandonos para los asesores de Ventas (H13, P36 y P37): nombre,
// celular, paso y desde cuándo, sin el documento ni la fecha de nacimiento.
import { ZONA_HORARIA_DE_LIMA } from '../calendario/dias-de-lima.ts'
import { fechaEnPalabras } from '../calendario/fecha-en-palabras.ts'
import { correoConParrafos } from '../correos/correo.ts'
import type { Correo } from '../correos/correo.ts'
import { nombreCompleto } from '../declaracion-jurada/declaracion-jurada.ts'
import { comoTexto } from '../html/como-texto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import type { PasoPendiente } from './donde-se-quedo.ts'

const ASUNTO = 'Inscripciones a medias del Taller Trabajo de Investigación'
const TITULOS_DE_LA_TABLA = ['Nombre', 'Celular', 'Se quedó en', 'Desde']
const ESTILO_DE_LA_CELDA = 'style="padding:8px;border:1px solid #cccccc;text-align:left"'

export type Abandono = PasoPendiente & { readonly egresado: Egresado }

export function correoDelResumen(
  abandonos: readonly Abandono[],
  correosDeLosAsesores: readonly string[],
): Correo {
  const filas = abandonos.map(datosDelAbandono)
  return correoConParrafos({
    to: correosDeLosAsesores.join(','),
    subject: ASUNTO,
    parrafos: [
      'Estos egresados llevan más de 48 horas en el mismo paso de su inscripción. Escríbeles por WhatsApp para ayudarlos a continuar.',
      'Cada egresado aparece una sola vez por paso: mañana no se repite.',
      'Antes de hablar de pagos o deudas, confirma que hablas con el egresado. No reenvíes esta lista: tiene datos personales.',
    ],
    htmlFinal: [tabla(filas)],
    textoFinal: filas.map(enTexto),
  })
}

// En el orden de los títulos de la tabla.
function datosDelAbandono({ egresado, paso, desde }: Abandono): string[] {
  return [
    nombreCompleto(egresado),
    egresado.celular.trim() || 'Sin celular registrado',
    paso,
    fechaEnPalabras(desde, ZONA_HORARIA_DE_LIMA),
  ]
}

function tabla(filas: readonly string[][]): string {
  const celdas = (datos: readonly string[], etiqueta: 'th' | 'td') =>
    datos.map((dato) => `<${etiqueta} ${ESTILO_DE_LA_CELDA}>${comoTexto(dato)}</${etiqueta}>`).join('')
  return [
    '<table style="border-collapse:collapse">',
    `<tr>${celdas(TITULOS_DE_LA_TABLA, 'th')}</tr>`,
    ...filas.map((datos) => `<tr>${celdas(datos, 'td')}</tr>`),
    '</table>',
  ].join('\n')
}

// Para los programas de correo que no muestran HTML: el nombre y, debajo, cada dato con su
// título.
function enTexto([nombre = '', ...datos]: readonly string[]): string {
  const [, ...titulos] = TITULOS_DE_LA_TABLA
  return [nombre, ...datos.map((dato, i) => `${titulos[i]}: ${dato}`)].join('\n')
}
