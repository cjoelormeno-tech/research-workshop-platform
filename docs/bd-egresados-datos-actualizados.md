# Mostrar en BD_Egresados los datos que corrige el egresado

Cuando un egresado corrige sus nombres, apellidos, correo personal o celular (H4), la app
guarda solo lo que cambió en la pestaña `Datos actualizados` de BD_Inscripciones. Joel
decidió (13/12/2026) que BD_Egresados también muestre esos datos corregidos. Este
documento explica cómo se ajustan las fórmulas de BD_Egresados para lograrlo, cómo se
probó y cómo deshacerlo.

El código de la app no cambia: la app ya usa siempre el dato más reciente de
`Datos actualizados`. Este ajuste es solo para quien mira la hoja.

## La regla

- Para cada egresado y cada dato (apellido paterno, apellido materno, nombres, teléfono y
  correo personal), BD_Egresados muestra el valor más reciente que el egresado escribió en
  `Datos actualizados`. Si nunca lo corrigió, muestra el de BD_Admisión, como hasta ahora.
- "Más reciente" es la última fila de ese egresado que trae ese dato: la misma regla que
  usa la app (`leerDatosActualizados`), para que la hoja y la app nunca muestren cosas
  distintas. Una fila que corrige solo el correo no borra un celular corregido antes.
- El número de documento se compara como lo compara la app: sin espacios, puntos ni
  guiones, en mayúsculas, y si la celda es un número, con ceros a la izquierda hasta 8
  dígitos (un DNI 00000007 guardado como el número 7).
- Correo institucional, fecha de nacimiento y las demás columnas no cambian.

## Por qué así

- BD_Egresados es todo fórmulas: Programa, ID, Año y Periodo_SAP salen de una fórmula que
  ordena a los egresados, y los demás datos se buscan por ID en BD_Admisión. Escribir encima
  borraría fórmulas y, al reordenarse la lista, el dato quedaría en la fila de otra persona.
  Por eso no se escribe en ella: sus fórmulas buscan primero el dato corregido.
- `Datos actualizados` está en otro archivo y guarda solo lo que cambió. Una pestaña
  auxiliar, `BD_Datos actualizados`, la trae con IMPORTRANGE y calcula una sola vez el dato
  más reciente de cada egresado. Las fórmulas de cada fila de BD_Egresados lo buscan ahí:
  así la hoja no hace una búsqueda completa en el historial por cada una de sus ~100.000
  filas.
- Mientras la pestaña auxiliar no esté conectada (o si la importación falla), BD_Egresados
  muestra exactamente lo mismo que antes: los datos de BD_Admisión.

## Las fórmulas

El archivo usa la configuración regional de España: los argumentos se separan con `;`.

### Pestaña auxiliar `BD_Datos actualizados` (nueva, en el archivo de egresados)

| Celda | Contenido |
|-------|-----------|
| A1:F1 | Los títulos `ID`, `Apellido Paterno`, `Apellido Materno`, `Nombres`, `Teléfono`, `Correo personal`, en ese orden (el mismo de las columnas E a I de BD_Egresados). |
| H1 | La importación del historial (ver abajo). Ocupa H:N. |
| O1 | El título `Clave`. |
| O2 | El documento de cada fila del historial, escrito como lo compara la app. |
| A2 | Los documentos que tienen alguna corrección, sin repetir. |
| B2 a F2 | El dato más reciente de cada documento (la misma fórmula, copiada hacia la derecha). |

`ID_DE_BD_INSCRIPCIONES` es el ID del Google Sheet BD_Inscripciones de la app (el mismo de
la propiedad `ID_BD_INSCRIPCIONES`). No se escribe en este repositorio.

H1:

```
=LET(datos; IMPORTRANGE("ID_DE_BD_INSCRIPCIONES"; "'Datos actualizados'!A:G"); FILTER(datos; INDEX(datos;;1)<>""))
```

O2:

```
=ARRAYFORMULA(LET(id; XLOOKUP("ID"; $H$1:$N$1; $H$2:$N); IF(id=""; ""; IF(ISNUMBER(id); TEXT(id; "00000000"); UPPER(REGEXREPLACE(id&""; "[\s.\-]"; ""))))))
```

A2:

```
=UNIQUE(FILTER($O$2:$O; $O$2:$O<>""))
```

B2 (copiar a C2, D2, E2 y F2):

```
=LET(campo; XLOOKUP(B$1; $H$1:$N$1; $H$2:$N); MAP(FILTER($A$2:$A; $A$2:$A<>""); LAMBDA(clave; IFERROR(CHOOSEROWS(FILTER(campo; $O$2:$O=clave; campo<>""); -1); ""))))
```

Las columnas del historial se buscan por su título, como en la app: si en
`Datos actualizados` cambian de orden, las fórmulas siguen funcionando.

### BD_Egresados, columnas E a I (reemplaza las fórmulas actuales)

La fórmula de E2, copiada a E2:I hasta la última fila de la cuadrícula:

```
=LET(clave; IF(ISNUMBER($B2); TEXT($B2; "00000000"); UPPER(REGEXREPLACE($B2&""; "[\s.\-]"; ""))); corregido; IF($B2=""; ""; XLOOKUP(clave; 'BD_Datos actualizados'!$A:$A; 'BD_Datos actualizados'!B:B; "")); IF(corregido<>""; corregido; IFERROR(XLOOKUP($B2; 'BD_Admisión'!$A:$A; 'BD_Admisión'!B:B); "")))
```

Al copiarla hacia la derecha, `B:B` pasa a `C:C`, `D:D`, `E:E` y `F:F` en las dos
pestañas, que es justo la correspondencia de hoy: E (Apellido Paterno) con PATERNO,
F con MATERNO, G (Nombres) con NOMBRES, H (Teléfono) con TELEFONO2 e I (Correo personal)
con EMAIL.

Las fórmulas que reemplaza eran, por ejemplo en E2,
`=IFERROR(XLOOKUP(B2;'BD_Admisión'!A:A;'BD_Admisión'!B:B);"")`, una por celda.

## Cómo se probó (13/12/2026)

En dos archivos nuevos con datos ficticios, sin tocar la hoja real:
"PRUEBA ficticia - BD_Inscripciones" (con su pestaña `Datos actualizados`) y "PRUEBA
ficticia - Egresados con datos actualizados" (con BD_Egresados, BD_Admisión y la pestaña
auxiliar, con las fórmulas de arriba). Se comprobó que:

- sin conexión con BD_Inscripciones, BD_Egresados muestra lo mismo que antes;
- un egresado con dos correcciones de correo muestra la última, y conserva el celular que
  corrigió en otra fila;
- quien figura en dos programas ve sus datos corregidos en ambas filas;
- un DNI guardado como número en BD_Egresados (1) encuentra su corrección guardada como
  texto (00000001), y una corrección guardada como número (2) encuentra al egresado;
- un carné de 9 dígitos con ceros a la izquierda y un pasaporte escrito en minúsculas en
  BD_Egresados encuentran su corrección;
- una corrección de un documento que no está en BD_Egresados no aparece en ninguna fila;
- una corrección nueva aparece en BD_Egresados en cuanto llega al historial.

La importación entre archivos se reemplazó durante la prueba por una pestaña con las
mismas filas, porque IMPORTRANGE necesita que una persona pulse "Permitir acceso" una vez.

## Cómo aplicarlo en la hoja real

Requiere la aprobación de Joel y que exista la BD_Inscripciones de la app publicada.

1. Revisar que nadie esté editando la hoja y anotar la hora (para volver atrás con el
   historial de versiones si hace falta).
2. Crear la pestaña `BD_Datos actualizados` con las fórmulas de arriba.
3. Reemplazar las fórmulas de BD_Egresados E2:I (todas las filas de la cuadrícula). Con la
   API de Sheets basta un `repeatCell` con la fórmula de E2 sobre ese rango: Sheets ajusta
   las referencias de cada celda.
4. Comprobar que BD_Egresados muestra lo mismo que antes (la pestaña auxiliar aún no tiene
   datos).
5. Cuando exista BD_Inscripciones: poner su ID en H1 y pulsar "Permitir acceso" en esa
   celda. Lo hace una persona con acceso a BD_Inscripciones y permiso de edición en el
   archivo de egresados.
6. Corregir un dato con un egresado ficticio en la copia de prueba de la app y ver que
   BD_Egresados lo muestra.

## Qué tener en cuenta

- IMPORTRANGE se actualiza cuando se abre el archivo y, mientras está abierto, cada hora.
  BD_Egresados puede tardar en mostrar una corrección; la app no depende de eso, porque lee
  `Datos actualizados` directamente.
- Una vez que se pulsa "Permitir acceso", cualquier persona con permiso de **edición** en el
  archivo de egresados puede importar cualquier pestaña de BD_Inscripciones, incluida
  `Deudas` (así funciona IMPORTRANGE). Por eso la lista de editores del archivo de egresados
  debe ser mínima. Quien solo puede ver el archivo no puede escribir fórmulas.
- La pestaña auxiliar muestra los datos corregidos a quien pueda ver el archivo de
  egresados: los mismos datos de contacto que ya muestra BD_Egresados.
- La pestaña auxiliar se crea con 1.000 filas, unas 1.000 correcciones. Si el historial
  crece más, hay que agregarle filas. Si la importación falla por cualquier motivo,
  BD_Egresados vuelve a mostrar los datos de BD_Admisión: nunca muestra un dato de otra
  persona.

## Cómo deshacerlo

- Lo más simple: Archivo > Historial de versiones, y restaurar la versión anterior al cambio.
- O, sin perder otros cambios: volver a poner en BD_Egresados E2:I la fórmula de antes
  (con `repeatCell`, como
  `=IFERROR(XLOOKUP($B2;'BD_Admisión'!$A:$A;'BD_Admisión'!B:B);"")` en E2) y borrar la
  pestaña `BD_Datos actualizados`.
