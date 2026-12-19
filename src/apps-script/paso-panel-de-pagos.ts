// H9: el panel de pagos. Solo entran las cuentas de la propiedad CUENTAS_DE_PAGOS.

const SIN_ACCESO = { autorizado: false, mensaje: 'Sin acceso' } as const

export function abrirPanelDePagos(): typeof SIN_ACCESO {
  return SIN_ACCESO
}
