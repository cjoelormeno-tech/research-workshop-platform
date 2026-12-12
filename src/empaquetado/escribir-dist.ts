// npm run empaquetar: deja en dist/ lo que clasp sube a Apps Script.
import { fileURLToPath } from 'node:url'

import { escribirPaquete } from './empaquetar.ts'

await escribirPaquete(fileURLToPath(new URL('../../dist/', import.meta.url)))
