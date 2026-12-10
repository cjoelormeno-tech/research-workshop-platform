#!/usr/bin/env bash
# Hook SessionStart: instala las dependencias de desarrollo (entre ellas Probity)
# desde package-lock.json si aún no están instaladas. Así el hook de PreToolUse
# usa la versión fijada y verificada del lockfile en lugar de descargarla.
# Nunca bloquea el inicio de la sesión: si falla, avisa y sigue.
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/..}" || exit 0
if [ -d node_modules/@nizos/probity ]; then
  exit 0
fi
if ! npm ci --no-audit --no-fund --loglevel=error >&2; then
  echo "Aviso: no se pudieron instalar las dependencias. Probity se descargará con npx en el primer uso." >&2
fi
exit 0
