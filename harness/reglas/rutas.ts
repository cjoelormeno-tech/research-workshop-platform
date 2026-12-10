// Reconoce archivos de prueba por su ruta, sin importar el ejecutor de pruebas.
const PATRONES_DE_PRUEBA: readonly RegExp[] = [
  /(^|\/)(test|tests|__tests__)\//,
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  /(^|\/)test_[^/]*\.py$/,
  /_test\.py$/,
]

export function esArchivoDePrueba(ruta: string): boolean {
  return PATRONES_DE_PRUEBA.some((patron) => patron.test(ruta))
}
