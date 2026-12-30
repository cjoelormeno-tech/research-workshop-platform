// Arma el paquete que se sube a Apps Script con clasp. Apps Script no tiene
// módulos: todo va en un solo archivo y cada función declarada en el nivel
// superior se puede llamar desde el navegador. Por eso el código queda encerrado
// en una función (formato iife) y solo los puntos de entrada quedan a la vista.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

import { DECLARACIONES_DEL_ANEXO_3 } from '../declaracion-jurada/anexo-3.ts'

const PUNTOS_DE_ENTRADA = [
  'doGet',
  'ingresarALaApp',
  'confirmarDatos',
  'aceptarDeclaracion',
  'subirDocumento',
  'descargarDeclaracion',
  'confirmarPreinscripcion',
  'cerrarSesion',
  'abrirPanelDePagos',
  'subirRecibo',
  'marcarDeuda',
  'marcarSinDeuda',
  'subirComprobanteDePago',
  'verComprobanteDePago',
  'marcarComprobanteValido',
  'marcarComprobanteNoValido',
  // Los llaman sus activadores diarios (H12 y H13).
  'enviarRecordatorios',
  'enviarResumenDeAbandonos',
] as const
// Una variable (no una función): el navegador no la puede llamar.
const NOMBRE_DEL_PAQUETE = 'App_'
// Se copia tal cual: el manifiesto de Apps Script.
const ARCHIVOS_TAL_CUAL = ['appsscript.json'] as const
const PAGINA_DE_INGRESO = 'ingreso.html'
// Las páginas reciben lo incrustado de la marca: la del egresado y la del panel (H9).
const PAGINAS = [PAGINA_DE_INGRESO, 'pagos.html'] as const
// La marca de la página donde va el texto del Anexo 3.
const MARCA_DEL_ANEXO_3 = '<!-- ANEXO_3 -->'
// La marca de los estilos donde va la letra Poppins de la landing (H17), en base64.
const MARCA_DE_LA_LETRA = '/* POPPINS */'
const CARPETA_DE_LAS_FUENTES = new URL('../landing/fuentes/', import.meta.url)
// La marca de la cabecera donde va el logo blanco de la landing (H17), en base64.
const MARCA_DEL_LOGO = 'LOGO_USMP_VIRTUAL'
const LOGO_BLANCO = new URL('../landing/imagenes/logo-usmp-virtual-blanco.png', import.meta.url)

const CARPETA_APPS_SCRIPT = new URL('../apps-script/', import.meta.url)
const ENTRADA = fileURLToPath(new URL('punto-de-entrada.ts', CARPETA_APPS_SCRIPT))

export async function empaquetar(): Promise<Record<string, string>> {
  const copias = await Promise.all(
    ARCHIVOS_TAL_CUAL.map(async (nombre) => [
      nombre,
      await readFile(new URL(nombre, CARPETA_APPS_SCRIPT), 'utf8'),
    ]),
  )
  const paginas = await Promise.all(
    PAGINAS.map(async (nombre) => [nombre, await paginaConLaMarca(nombre)]),
  )
  return {
    'Codigo.js': await empaquetarElCodigo(),
    ...Object.fromEntries(paginas),
    ...Object.fromEntries(copias),
  }
}

export async function paginaDeIngreso(): Promise<string> {
  return paginaConLaMarca(PAGINA_DE_INGRESO)
}

// Cada página con lo que lleva incrustado: el texto del Anexo 3 en la DJ, el mismo del PDF
// (H7), y la letra Poppins y el logo (H17): no se descargan de otro sitio.
async function paginaConLaMarca(nombre: string): Promise<string> {
  const pagina = await readFile(new URL(nombre, CARPETA_APPS_SCRIPT), 'utf8')
  const letra = await letraPoppins()
  const logo = (await readFile(LOGO_BLANCO)).toString('base64')
  return pagina
    .replace(MARCA_DEL_ANEXO_3, () => DECLARACIONES_DEL_ANEXO_3)
    .replace(MARCA_DE_LA_LETRA, () => letra)
    .replace(MARCA_DEL_LOGO, () => logo)
}

async function letraPoppins(): Promise<string> {
  const reglas = await Promise.all(
    [400, 700].map(async (peso) => {
      const archivo = new URL(`poppins-latin-${peso}-normal.woff2`, CARPETA_DE_LAS_FUENTES)
      const base64 = (await readFile(archivo)).toString('base64')
      return `@font-face {
        font-family: 'Poppins';
        font-weight: ${peso};
        font-display: swap;
        src: url(data:font/woff2;base64,${base64}) format('woff2');
      }`
    }),
  )
  return reglas.join('\n')
}

// clasp sube todo lo que hay en la carpeta: se vacía antes, para no subir restos
// de un paquete anterior.
export async function escribirPaquete(carpeta: string): Promise<void> {
  const archivos = await empaquetar()
  await rm(carpeta, { recursive: true, force: true })
  await mkdir(carpeta, { recursive: true })
  for (const [nombre, contenido] of Object.entries(archivos)) {
    await writeFile(join(carpeta, nombre), contenido)
  }
}

async function empaquetarElCodigo(): Promise<string> {
  const resultado = await build({
    entryPoints: [ENTRADA],
    bundle: true,
    format: 'iife',
    globalName: NOMBRE_DEL_PAQUETE,
    target: 'es2019',
    // La letra Poppins de la DJ (H16) va dentro del código, en base64.
    loader: { '.woff2': 'base64' },
    write: false,
    footer: { js: PUNTOS_DE_ENTRADA.map(declararPuntoDeEntrada).join('\n') },
  })
  return resultado.outputFiles[0]?.text ?? ''
}

function declararPuntoDeEntrada(nombre: string): string {
  return `function ${nombre}(...argumentos) { return ${NOMBRE_DEL_PAQUETE}.${nombre}(...argumentos) }`
}
