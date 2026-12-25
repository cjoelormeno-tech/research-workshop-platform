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
] as const
// Una variable (no una función): el navegador no la puede llamar.
const NOMBRE_DEL_PAQUETE = 'App_'
// Se copian tal cual: el manifiesto de Apps Script y la página del panel de pagos (H9).
const ARCHIVOS_TAL_CUAL = ['appsscript.json', 'pagos.html'] as const
const PAGINA_DE_INGRESO = 'ingreso.html'
// La marca de la página donde va el texto del Anexo 3.
const MARCA_DEL_ANEXO_3 = '<!-- ANEXO_3 -->'

const CARPETA_APPS_SCRIPT = new URL('../apps-script/', import.meta.url)
const ENTRADA = fileURLToPath(new URL('punto-de-entrada.ts', CARPETA_APPS_SCRIPT))

export async function empaquetar(): Promise<Record<string, string>> {
  const copias = await Promise.all(
    ARCHIVOS_TAL_CUAL.map(async (nombre) => [
      nombre,
      await readFile(new URL(nombre, CARPETA_APPS_SCRIPT), 'utf8'),
    ]),
  )
  return {
    'Codigo.js': await empaquetarElCodigo(),
    [PAGINA_DE_INGRESO]: await paginaDeIngreso(),
    ...Object.fromEntries(copias),
  }
}

// La página de ingreso con el texto del Anexo 3 en la DJ: el mismo del PDF (H7).
export async function paginaDeIngreso(): Promise<string> {
  const pagina = await readFile(new URL(PAGINA_DE_INGRESO, CARPETA_APPS_SCRIPT), 'utf8')
  return pagina.replace(MARCA_DEL_ANEXO_3, () => DECLARACIONES_DEL_ANEXO_3)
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
