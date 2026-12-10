// Adaptado del hook config-protection de ECC (github.com/affaan-m/ECC, licencia MIT).
// Los agentes tienden a "arreglar" un error debilitando la configuración del
// linter o del formateador. Esta regla bloquea modificar esos archivos cuando
// ya existen (crearlos por primera vez sí se permite).
import { existsSync } from 'node:fs'
import path from 'node:path'

import type { Rule } from '@nizos/probity'

const ARCHIVOS_PROTEGIDOS = new Set([
  '.eslintrc',
  '.eslintrc.js',
  '.eslintrc.cjs',
  '.eslintrc.json',
  '.eslintrc.yml',
  '.eslintrc.yaml',
  'eslint.config.js',
  'eslint.config.mjs',
  'eslint.config.cjs',
  'eslint.config.ts',
  'eslint.config.mts',
  '.prettierrc',
  '.prettierrc.js',
  '.prettierrc.cjs',
  '.prettierrc.json',
  '.prettierrc.yml',
  '.prettierrc.yaml',
  'prettier.config.js',
  'prettier.config.cjs',
  'prettier.config.mjs',
  'biome.json',
  'biome.jsonc',
  '.ruff.toml',
  'ruff.toml',
  '.markdownlint.json',
  '.markdownlint.jsonc',
])

export function protegerConfiguracion(
  opciones: { existe?: (ruta: string) => boolean } = {},
): Rule {
  const existe = opciones.existe ?? existsSync
  return (action) => {
    if (action.kind !== 'write') return { kind: 'pass' }
    if (!ARCHIVOS_PROTEGIDOS.has(path.posix.basename(action.path))) return { kind: 'pass' }
    if (!existe(action.path)) return { kind: 'pass' }
    return {
      kind: 'violation',
      reason:
        'No modifiques la configuración del linter o del formateador para que algo pase: ' +
        'corrige el código. Si el cambio de configuración es realmente necesario, explícale ' +
        'al usuario por qué y espera su aprobación.',
    }
  }
}
