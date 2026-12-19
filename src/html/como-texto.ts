// Escribir en HTML, como texto, lo que viene de las hojas o de Drive (la DJ y los correos).

const CARACTERES_DE_HTML: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

// Un nombre con "<" o comillas no puede agregar nada al documento.
export function comoTexto(valor: string): string {
  return valor.replace(/[&<>"']/g, (caracter) => CARACTERES_DE_HTML[caracter] ?? caracter)
}
