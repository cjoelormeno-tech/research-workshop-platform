---
name: verificacion-antes-de-pr
description: Verifica el trabajo antes de abrir un PR (pruebas, tipos, linter, secretos, datos personales y revisión del diff) y produce un informe LISTO / NO LISTO. Úsala al cerrar una historia y antes de pedir revisión.
---

# Verificación antes del PR

Adaptada de la skill `verification-loop` de ECC (affaan-m/ECC, MIT).

## Fases

Ejecuta cada fase con el comando real del stack (revisa `package.json`). Si una fase no
aplica todavía (por ejemplo, no hay linter), márcala "no aplica", no "aprobada".

1. **Compilación**, si el stack compila. Si falla, detente y corrige.
2. **Tipos**, si el stack los tiene (por ejemplo, `npx --no-install tsc --noEmit`).
3. **Linter.**
4. **Pruebas**: toda la suite (`npm test`). Anota totales, aprobadas y falladas. Si hay
   herramienta de cobertura, anota el porcentaje como señal, no como meta.
5. **Secretos y datos personales** en el diff de la rama:
   - `git diff main...HEAD` y busca claves, tokens, contraseñas.
   - Busca DNI, correos y teléfonos que no sean ficticios.
   - Busca `console.log` de depuración.
6. **Disciplina de commits**: `git log --oneline main..HEAD`. Todos empiezan con
   `[estructural]` o `[conductual]` y ninguno mezcla ambos.
7. **Revisión del diff**: cambios no intencionales, casos borde, manejo de errores.
8. **Agentes**: `revisor-codigo` siempre; `revisor-seguridad` si se tocaron datos
   personales, autenticación, archivos subidos o el estado de pago.

## Informe

```
INFORME DE VERIFICACIÓN
=======================
Compilación: APROBADA | FALLÓ | NO APLICA
Tipos:       APROBADA | FALLÓ (N errores) | NO APLICA
Linter:      APROBADA | FALLÓ (N avisos) | NO APLICA
Pruebas:     APROBADA | FALLÓ (X/Y, cobertura Z %)
Seguridad:   APROBADA | FALLÓ (N hallazgos)
Commits:     APROBADA | FALLÓ
Diff:        N archivos cambiados

Resultado:   LISTO | NO LISTO para PR
Entorno real: NO REALIZADO | NO APLICA (las verificaciones locales no prueban producción)

Pendientes:
1. ...
```

Publicar, desplegar o unir a `main` no es parte de esta skill: requiere la aprobación
explícita del usuario.
