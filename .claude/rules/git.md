# Git y pull requests

Adaptado de `rules/common/git-workflow.md` de ECC (MIT). En lugar de los "conventional
commits" de ECC, este proyecto usa la disciplina Tidy First de Kent Beck.

## Commits

- Cada mensaje empieza con `[estructural]` o `[conductual]` (el hook lo exige):
  - `[estructural]`: reordena sin cambiar la conducta (renombrar, extraer, mover, documentar).
  - `[conductual]`: agrega o cambia funcionalidad, siempre con su prueba.
- Nunca mezcles ambos en un commit. Si necesitas los dos, primero el estructural.
- Commit solo con toda la suite en verde, ejecutada después del último cambio (el hook
  lo exige) y sin advertencias del linter.
- Commits pequeños y frecuentes: una unidad lógica por commit.
- Mensajes en español, en imperativo: `[conductual] Rechazar inscripción sin pago validado`.

## Ramas y pull requests

- Nunca trabajes directo en `main`. Cada historia va en su rama y se integra por PR.
- El PR se escribe en español, para el cliente: qué cambia para el usuario, cómo se probó
  y qué queda pendiente.
- Revisa el historial completo de la rama (`git diff main...HEAD`), no solo el último commit.
- Nunca `--no-verify` ni `git push --force` (el hook lo bloquea).
- Abrir un PR es reversible; **unirlo a `main`, publicar o desplegar no lo es**: requiere la
  aprobación explícita del usuario.
