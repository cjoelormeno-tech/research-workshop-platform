// Arma el paquete que se sube a Apps Script con clasp. Apps Script no tiene
// módulos: todo va en un solo archivo y cada función declarada en el nivel
// superior se puede llamar desde el navegador. Por eso el código queda encerrado
// en una función (formato iife) y solo los puntos de entrada quedan a la vista.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

const PUNTOS_DE_ENTRADA = ['doGet', 'ingresarALaApp'] as const
// Una variable (no una función): el navegador no la puede llamar.
const NOMBRE_DEL_PAQUETE = 'App_'
// Se copian tal cual: la página y el manifiesto de Apps Script.
const ARCHIVOS_TAL_CUAL = ['ingreso.html', 'appsscript.json'] as const

const CARPETA_APPS_SCRIPT = new URL('../apps-script/', import.meta.url)
const ENTRADA = fileURLToPath(new URL('punto-de-entrada.ts', CARPETA_APPS_SCRIPT))

export async function empaquetar(): Promise<Record<string, string>> {
  const copias = await Promise.all(
    ARCHIVOS_TAL_CUAL.map(async (nombre) => [
      nombre,
      await readFile(new URL(nombre, CARPETA_APPS_SCRIPT), 'utf8'),
    ]),
  )
  return { 'Codigo.js': await empaquetarElCodigo(), ...Object.fromEntries(copias) }
}

async function empaquetarElCodigo(): Promise<string> {
  const resultado = await build({
    entryPoints: [ENTRADA],
    bundle: true,
    format: 'iife',
    globalName: NOMBRE_DEL_PAQUETE,
    target: 'es2019',
    write: false,
    footer: { js: PUNTOS_DE_ENTRADA.map(declararPuntoDeEntrada).join('\n') },
  })
  return resultado.outputFiles[0]?.text ?? ''
}

function declararPuntoDeEntrada(nombre: string): string {
  return `function ${nombre}(...argumentos) { return ${NOMBRE_DEL_PAQUETE}.${nombre}(...argumentos) }`
}
