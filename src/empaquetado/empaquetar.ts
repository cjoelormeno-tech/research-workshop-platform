// Arma el paquete que se sube a Apps Script con clasp. Apps Script no tiene
// módulos: todo va en un solo archivo y cada función declarada en el nivel
// superior se puede llamar desde el navegador. Por eso el código queda encerrado
// en una función (formato iife) y solo los puntos de entrada quedan a la vista.
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

const PUNTOS_DE_ENTRADA = ['doGet', 'ingresarALaApp'] as const
// Una variable (no una función): el navegador no la puede llamar.
const NOMBRE_DEL_PAQUETE = 'App_'

const ENTRADA = fileURLToPath(new URL('../apps-script/punto-de-entrada.ts', import.meta.url))

export async function empaquetar(): Promise<Record<string, string>> {
  const resultado = await build({
    entryPoints: [ENTRADA],
    bundle: true,
    format: 'iife',
    globalName: NOMBRE_DEL_PAQUETE,
    target: 'es2019',
    write: false,
    footer: { js: PUNTOS_DE_ENTRADA.map(declararPuntoDeEntrada).join('\n') },
  })
  return { 'Codigo.js': resultado.outputFiles[0]?.text ?? '' }
}

function declararPuntoDeEntrada(nombre: string): string {
  return `function ${nombre}(...argumentos) { return ${NOMBRE_DEL_PAQUETE}.${nombre}(...argumentos) }`
}
