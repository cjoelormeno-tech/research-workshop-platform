# Pruebas

Adaptado de `rules/common/testing.md` de ECC (MIT) y del CLAUDE.md de Kent Beck (MIT).

## TDD obligatorio (rojo, verde, refactor)

1. Escribe una sola prueba, la más simple que falle y que defina un incremento pequeño.
2. Ejecuta la suite y **mírala fallar** por la razón esperada.
3. Escribe el mínimo código para que pase. Nada más.
4. Ejecuta toda la suite y mírala pasar.
5. Refactoriza solo en verde, ejecutando la suite después de cada paso.

El hook Probity bloquea código de producción sin una prueba en rojo previa.

## Cómo escribir las pruebas

- Nombres que describen conducta, en español:
  `rechaza la inscripción cuando el pago no fue validado`.
- Estructura Preparar, Actuar, Verificar (AAA).
- Prueba conducta, no detalles internos.
- Pruebas independientes entre sí: sin estado compartido.
- Aserciones concretas: una prueba que no puede fallar no prueba nada.
- Al corregir un defecto: primero una prueba que lo reproduzca a nivel de la funcionalidad,
  luego la prueba más pequeña posible, y después haz pasar ambas.

## Casos que conviene incluir en la lista de pruebas

Tomados del agente `tdd-guide` de ECC, para pensar la lista de `plan.md`
(se agregan de a uno, no todos de golpe):

- Datos vacíos o ausentes.
- Formatos inválidos (DNI, correo, código de egresado).
- Valores límite (fechas de cierre, cupos).
- Caminos de error (servicio externo caído, archivo dañado).
- Caracteres especiales en nombres (tildes, ñ, apóstrofos).

## Cobertura

ECC exige 80 % de cobertura. Aquí la cobertura es una **consecuencia** de TDD, no una meta:
si al revisar una historia aparece código sin cubrir, es señal de que se escribió sin
prueba previa, y se corrige con una prueba, no con pruebas escritas después para subir el
número.

## Prohibido

- `skip`, `only`, `xit`, `xfail` o cualquier forma de desactivar pruebas (el hook lo bloquea).
- Cambiar una prueba para que pase en lugar de corregir el código, salvo que la prueba esté
  mal; en ese caso, detente y explícaselo al usuario.
- Usar datos reales de egresados en pruebas: usa datos ficticios evidentes.
