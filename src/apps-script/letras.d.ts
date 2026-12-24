// El empaquetado (esbuild) entrega cada letra woff2 como texto en base64 (H16). Solo la
// importan los adaptadores, que las pruebas cargan desde el paquete y no desde Node.
declare module '*.woff2' {
  const base64: string
  export default base64
}
