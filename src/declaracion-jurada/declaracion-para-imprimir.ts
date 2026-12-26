// La DJ completa que el egresado descarga en PDF (H7): el Anexo 3 con sus datos, la
// fecha y su firma.
import { ZONA_HORARIA_DE_LIMA } from '../calendario/dias-de-lima.ts'
import { diaMesYAnio } from '../calendario/fecha-en-palabras.ts'
import { comoTexto } from '../html/como-texto.ts'
import type { Egresado } from '../ingreso/reconocer-egresado.ts'
import { NOMBRE_DEL_PROGRAMA_DEL_PILOTO } from '../ingreso/requisitos.ts'
import { DECLARACIONES_DEL_ANEXO_3 } from './anexo-3.ts'
import { nombreCompleto } from './declaracion-jurada.ts'
import type { MedidasDeLaImagen } from './medidas-de-la-imagen.ts'

// La ciudad del Anexo 3, donde está USMP Virtual.
const LUGAR = 'San Isidro'
// Con 8,5 puntos (y los márgenes cortos de abajo) el Anexo 3 cabe en una hoja carta o A4
// con la firma, aun con márgenes de una pulgada: se probó con una firma alta en Chromium.
const TAMANO_DE_LA_LETRA = '8.5pt'
// Unos 4 cm, como en los anexos. Sin alto, el logo conserva su proporción.
const ANCHO_DEL_LOGO_EN_PIXELES = 150
// Unos 5 × 2 cm: lo que deja la hoja para que la DJ quepa en una sola con la firma.
const RECUADRO_DE_LA_FIRMA: MedidasDeLaImagen = { ancho: 200, alto: 70 }

export type DeclaracionParaImprimir = {
  // Con lo que corrigió en "Confirma tus datos" (H4).
  readonly egresado: Egresado
  // Cuando se arma el PDF, que es cuando la firma queda puesta en la DJ.
  readonly fecha: Date
  // La imagen de la firma que subió (H6), con sus medidas si se pudieron leer.
  readonly firma: ImagenIncrustada & { readonly medidas?: MedidasDeLaImagen }
  // El logo de USMP Virtual (Joel, 24/12: como en los anexos del documento del taller).
  readonly logo?: ImagenIncrustada
  // La letra de USMP Virtual, normal y negrita, en woff2 y en base64.
  readonly poppins: LetraPoppins
}

// Una imagen dentro del documento: su tipo (image/png o image/jpeg) y su contenido en
// base64. Así el PDF se ve igual sin conexión.
type ImagenIncrustada = { readonly tipo: string; readonly base64: string }

type LetraPoppins = { readonly normal: string; readonly negrita: string }

// Una página web que Apps Script convierte en PDF. A diferencia de la pantalla, lleva
// el documento, el correo y el celular completos. La firma va dentro del documento.
export function declaracionParaImprimir({
  egresado,
  fecha,
  firma,
  logo,
  poppins,
}: DeclaracionParaImprimir): string {
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>Declaración jurada</title>
    <style>
      ${letraIncrustada(poppins)}
      body {
        margin: 0;
        font-family: 'Poppins', Arial, sans-serif;
        font-size: ${TAMANO_DE_LA_LETRA};
        line-height: 1.3;
      }
      h1 { font-size: 1.25em; margin: 0.4em 0 0.8em; }
      #cierre { margin-top: 0.6em; }
      p { margin: 0 0 0.5em; }
      ol, ul { margin: 0 0 0.6em; }
      #datos-del-egresado { margin-bottom: 0.8em; }
      #datos-del-egresado p { margin: 0 0 0.1em; }
    </style>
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
        src="${direccionDeLaImagen(firma)}"
        ${medidaEnLaHoja(firma.medidas)}
        alt=""
      />
      <p>Firma</p>
    </div>
  </body>
</html>`
}

// Dentro del documento, como la firma: el conversor no descarga letras de internet.
function letraIncrustada({ normal, negrita }: LetraPoppins): string {
  return [
    [400, normal],
    [700, negrita],
  ]
    .map(
      ([peso, base64]) => `@font-face {
        font-family: 'Poppins';
        font-weight: ${peso};
        src: url(data:font/woff2;base64,${base64}) format('woff2');
      }`,
    )
    .join('\n')
}

// La firma entra entera en el recuadro, con su proporción. Va como atributos y no como
// estilos: el conversor de Apps Script entiende pocos estilos. Sin medidas, solo el
// ancho: sin alto, la firma conserva su proporción.
function medidaEnLaHoja(medidas: MedidasDeLaImagen | undefined): string {
  if (!medidas) return `width="${RECUADRO_DE_LA_FIRMA.ancho}"`
  if (medidas.girada) return `width="${anchoDeFirmaGirada(medidas)}"`
  const escala = Math.min(
    RECUADRO_DE_LA_FIRMA.ancho / medidas.ancho,
    RECUADRO_DE_LA_FIRMA.alto / medidas.alto,
  )
  return `width="${Math.round(medidas.ancho * escala)}" height="${Math.round(medidas.alto * escala)}"`
}

// No se sabe si el conversor endereza una foto girada (EXIF): el ancho que la deja dentro
// del recuadro tanto de pie como acostada. Hacia abajo, para no pasarse del alto.
function anchoDeFirmaGirada({ ancho, alto }: MedidasDeLaImagen): number {
  const { ancho: anchoMaximo, alto: altoMaximo } = RECUADRO_DE_LA_FIRMA
  return Math.floor(Math.min(anchoMaximo, (altoMaximo * ancho) / alto, (altoMaximo * alto) / ancho))
}

// La imagen escrita dentro de su dirección (data:), escapada como texto.
function direccionDeLaImagen({ tipo, base64 }: ImagenIncrustada): string {
  return `data:${comoTexto(tipo)};base64,${comoTexto(base64)}`
}

function imagenDelLogo(logo: ImagenIncrustada): string {
  return `<div id="logo" style="text-align: right">
      <img
        src="${direccionDeLaImagen(logo)}"
        width="${ANCHO_DEL_LOGO_EN_PIXELES}"
        alt=""
      />
    </div>`
}

// "San Isidro, 21 de diciembre de 2026": el día en Lima.
export function lugarYFecha(fecha: Date): string {
  return `${LUGAR}, ${diaMesYAnio(fecha, ZONA_HORARIA_DE_LIMA)}`
}
