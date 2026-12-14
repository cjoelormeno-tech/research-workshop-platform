# Avisos de terceros

Este repositorio incluye material adaptado de los siguientes proyectos, con licencia MIT
salvo la tipografía Poppins (SIL Open Font License). Se reproducen sus avisos de copyright y
de licencia.

## ECC (Everything Claude Code)

- Fuente: https://github.com/affaan-m/ECC (versión 2.2.3, commit 4adeee6)
- Material adaptado y traducido: `.claude/agents/revisor-codigo.md`,
  `.claude/agents/revisor-seguridad.md`, `.claude/skills/verificacion-antes-de-pr/`,
  `.claude/rules/*.md` y `harness/reglas/proteger-configuracion.ts`.

```
MIT License

Copyright (c) 2026 Affaan Mustafa

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## CLAUDE.md de Kent Beck (BPlusTree3)

- Fuente: https://github.com/KentBeck/BPlusTree3/blob/main/rust/docs/CLAUDE.md
- Material adaptado y traducido: `CLAUDE.md` y `.claude/rules/*.md`.

```
MIT License

Copyright (c) 2025 Kent Beck

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Probity

- Fuente: https://github.com/nizos/probity (dependencia de desarrollo `@nizos/probity`,
  versión 1.10.1, licencia MIT, Copyright (c) 2026 Nizar Selander). No se copia su código: se
  instala desde npm y se configura en `probity.config.ts`.

## Poppins (tipografía de la landing)

- Fuente: https://github.com/itfoundry/Poppins, tomada del paquete `@fontsource/poppins`
  5.3.1. Copyright 2020 The Poppins Project Authors.
- Archivos: `src/landing/fuentes/poppins-latin-400-normal.woff2` y
  `src/landing/fuentes/poppins-latin-700-normal.woff2`.
- Licencia: SIL Open Font License 1.1 (no MIT). El texto completo está en
  `src/landing/fuentes/OFL.txt` y viaja con la página publicada.

## Glifo de WhatsApp (botón flotante de la landing)

- Fuente: Simple Icons 16.40.0 (https://github.com/simple-icons/simple-icons), que lo toma
  de los recursos de marca de WhatsApp (https://about.meta.com/brand/resources/whatsapp/whatsapp-brand).
- Archivo: `src/landing/imagenes/logo-whatsapp.svg` (el glifo en blanco sobre un círculo del
  verde de WhatsApp).
- Licencia de Simple Icons: CC0 1.0 (dominio público). WhatsApp es una marca de Meta: el
  logo se usa solo para llevar al chat de WhatsApp, como piden sus pautas de marca.

## pdf-lib y sus dependencias (paquete de Apps Script)

No se copian al repositorio: se instalan desde npm y `npm run empaquetar` los pone dentro
de `dist/Codigo.js`, el código que se sube a Apps Script. Sirven para unir la DJ con el
documento de identidad en un solo PDF (H7b).

- pdf-lib 1.17.1 (https://github.com/Hopding/pdf-lib): licencia MIT, Copyright (c) 2019
  Andrew Dillon.
- @pdf-lib/standard-fonts 1.0.0: licencia MIT, Copyright (c) 2018 Andrew Dillon.
- @pdf-lib/upng 1.0.1: licencia MIT, Copyright (c) 2017 Photopea.
- pako 1.0.11: licencias MIT y Zlib, Copyright (C) 2014-2017 Vitaly Puzrin y Andrei
  Tuputcyn.
- tslib 1.14.1: licencia 0BSD, Copyright (c) Microsoft Corporation.

El texto de la licencia MIT es el mismo que se reproduce arriba para ECC. Los textos
completos de cada licencia vienen con cada paquete, en `node_modules/<paquete>/`.
