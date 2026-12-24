// La DJ completa que el egresado descarga en PDF (H7): el Anexo 3 con sus datos, la
// fecha y su firma.
import { diaMesYAnio } from '../calendario/fecha-en-palabras.ts'
import { comoTexto } from '../html/como-texto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { NOMBRE_DEL_PROGRAMA_DEL_PILOTO } from '../ingreso/requisitos.ts'
import { DECLARACIONES_DEL_ANEXO_3 } from './anexo-3.ts'
import { nombreCompleto } from './declaracion-jurada.ts'
import type { MedidasDeLaImagen } from './medidas-de-la-imagen.ts'

// La ciudad del Anexo 3, donde está USMP Virtual.
const LUGAR = 'San Isidro'
const ZONA_HORARIA_DE_LIMA = 'America/Lima'
// Unos 6 cm en la hoja. Va como atributo y no como estilo: el conversor de Apps Script
// entiende pocos estilos. Sin alto, la firma conserva su proporción.
const ANCHO_DE_LA_FIRMA_EN_PIXELES = 240
// Unos 5 × 2 cm: lo que deja la hoja para que la DJ quepa en una sola con la firma.
const RECUADRO_DE_LA_FIRMA: MedidasDeLaImagen = { ancho: 200, alto: 70 }

export type DeclaracionParaImprimir = {
  // Con lo que corrigió en "Confirma tus datos" (H4).
  readonly egresado: Egresado
  // Cuando se arma el PDF, que es cuando la firma queda puesta en la DJ.
  readonly fecha: Date
  // La imagen de la firma que subió (H6): su tipo (image/png o image/jpeg) y su
  // contenido en base64.
  readonly firma: {
    readonly tipo: string
    readonly base64: string
    readonly medidas?: MedidasDeLaImagen
  }
  // El logo de USMP Virtual (Joel, 24/12: como en los anexos del documento del taller).
  readonly logo?: { readonly tipo: string; readonly base64: string }
}

// Una página web que Apps Script convierte en PDF. A diferencia de la pantalla, lleva
// el documento, el correo y el celular completos. La firma va dentro del documento.
export function declaracionParaImprimir({
  egresado,
  fecha,
  firma,
  logo,
}: DeclaracionParaImprimir): string {
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Declaración jurada</title>
  </head>
  <body>
    ${logo ? imagenDelLogo(logo) : ''}
    <h1 style="text-align: center">DECLARACIÓN JURADA DE PARTICIPACIÓN DEL TALLER DE INVESTIGACIÓN</h1>
    <div id="datos-del-egresado">
      <p>Yo, ${comoTexto(nombreCompleto(egresado))}</p>
      <p>Identificado(a) con documento N.º ${comoTexto(egresado.documento)}</p>
      <p>Egresado(a) de la ${NOMBRE_DEL_PROGRAMA_DEL_PILOTO}</p>
      <p>Correo electrónico: ${comoTexto(egresado.correoPersonal)}</p>
      <p>Teléfono: ${comoTexto(egresado.celular)}</p>
    </div>
    ${DECLARACIONES_DEL_ANEXO_3}
    <table id="cierre" style="width: 100%">
      <tr>
        <td>Atentamente,</td>
        <td style="text-align: right">${lugarYFecha(fecha)}</td>
      </tr>
    </table>
    <div id="firma">
      <img
        src="data:${comoTexto(firma.tipo)};base64,${comoTexto(firma.base64)}"
        ${medidaEnLaHoja(firma.medidas)}
        alt=""
      />
      <p>Firma</p>
    </div>
  </body>
</html>`
}

// La firma entra entera en el recuadro, con su proporción. Va como atributos y no como
// estilos: el conversor de Apps Script entiende pocos estilos.
function medidaEnLaHoja(medidas: MedidasDeLaImagen | undefined): string {
  if (!medidas) return `width="${ANCHO_DE_LA_FIRMA_EN_PIXELES}"`
  const escala = Math.min(
    RECUADRO_DE_LA_FIRMA.ancho / medidas.ancho,
    RECUADRO_DE_LA_FIRMA.alto / medidas.alto,
  )
  return `width="${Math.round(medidas.ancho * escala)}" height="${Math.round(medidas.alto * escala)}"`
}

function imagenDelLogo(logo: { readonly tipo: string; readonly base64: string }): string {
  return `<div id="logo" style="text-align: right">
      <img src="data:${comoTexto(logo.tipo)};base64,${comoTexto(logo.base64)}" alt="" />
    </div>`
}

// "San Isidro, 21 de diciembre de 2026": el día en Lima.
export function lugarYFecha(fecha: Date): string {
  return `${LUGAR}, ${diaMesYAnio(fecha, ZONA_HORARIA_DE_LIMA)}`
}
