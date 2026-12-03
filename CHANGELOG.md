# TRACKR — Changelog

Registro de cambios. Dos repos: **`trackr`** (frontend, este) y **`trackr-api`** (backend, Cloudflare Worker).
Convención de hashes: `frontend@xxxxxxx` / `backend@xxxxxxx`.

---

## 2026-12-03 — Gastos: base e IVA a la vista; neto después de IRPF

### ✨ Nuevo
- **Cada sección tiene su dirección**: `#info`, `#proyectos`, `#calendario`, `#dineros/ingresos|gastos|fiscal`, `#clientes`, `#facturas`, `#presupuestos`, `#configuracion`, `#guia` y `#proyecto/<id>`. Recargar te deja donde estabas (antes volvía a Info), atrás/adelante del navegador van entre secciones (antes sacaban de TRACKR) y se puede guardar o abrir en otra pestaña. Sigue siendo una sola página: cambiar de sección no recarga nada. Test: `test/direcciones.mjs`. _frontend_
- **Cobros sin factura en el resumen** (una beca o subvención que va solo a la renta): fila «Sin factura» por fecha de cobro, suma al neto y no entra en el 130. Antes, con el cambio a fecha de factura, desaparecían. Las flechas del resumen también saltan a meses que solo tienen una factura emitida. _frontend_
- **Neto nuevo en el resumen de Dineros y de Info**, por mes, trimestre y año: base facturada − gastos (sin el IVA que recuperas en el 303) − IRPF retenido − pago 130. Es el dinero que te queda tras pagar 303 y 130. Ahora cuenta por **fecha de factura** (como el 130), no por fecha de cobro: «Cobrado» pasa a «Facturado». **El 130 acumula desde enero como el real** (mismas casillas que la tarjeta del 130, con el 5 % de difícil justificación y la minoración): el trimestre es la casilla 19 de ese trimestre, cada mes es lo que añade a su trimestre (puede rebajarlo) y el año es la suma; meses, trimestres y año cuadran entre sí. El €/h real de Info usa este neto. Test: `test/neto-resumen.mjs`. _frontend_
- **Gastos desglosados en base + IVA.** En la lista de gastos de Dineros, cada gasto y cada entrada muestran «base + IVA» junto al total (solo si llevan IVA). _frontend_

### 🐛 Arreglado
- **Resumen en el móvil**: etiqueta e importe arriba y la barra debajo a todo el ancho (en fila, las barras se quedaban de dos centímetros). _frontend_

---

## 2026-11-22 — Presupuestos, sección propia

### 🔧 Cambiado
- **Presupuestos tiene su sitio en el menú**, justo debajo de Facturas, con su botón «+ Nuevo presupuesto». Antes era una lista al final de la vista de Facturas, mezclada con lo fiscal. Facturas queda solo con las facturas. La guía, en los tres idiomas, dice dónde están ahora. _frontend_

---

## 2026-11-20 — Revisión general: lo que se escapó, y estadísticas desmarcadas

### 🔒 Seguridad
- **Ids con comillas o HTML** (de un JSON importado, de la nube o de la copia de un cliente en el visor de la gestoría) ejecutaban código al pintar Proyectos, sin hacer clic. Ahora, al cargar, un id que no sea letras, cifras, `_` o `-` se rehace, y las referencias rotas (cliente, madre, subproyecto, línea de presupuesto) se quitan. La papelera también pasa por ahí, y lo que se recupera de ella vuelve a pasar por la frontera de tipos. _frontend_

### 🐛 Arreglado
- **La app instalada daba una página de error** al abrir un enlace con `.html` (`/303.html` redirige a `/303`): el service worker rehacía la petición y el navegador rechazaba la respuesta. Ahora las navegaciones van tal cual y no se guarda en caché ninguna redirección. _frontend_
- **Fusión entre dispositivos**: una factura borrada y vuelta a emitir con el mismo número ya no se pierde; un subproyecto convertido en hijo en un dispositivo ya no deja el importe contado dos veces si el otro tocó la madre; y la papelera vaciada en uno no vuelve desde el otro. _frontend_
- **Números de presupuesto escritos a mano** («P-3», «2026/04») ya no se cambian por «0» al cargar. _frontend_
- **Aceptar un presupuesto** ya no dice que ha aplicado importes que no aplica (líneas sueltas en un proyecto con subproyectos) ni toca un proyecto con factura anulada. _frontend_
- **Volver a subproyecto**: un hijo gratis ya no mete dinero en la madre, y una madre gratis no lo admite. _frontend_
- **«1,500» con la app en inglés son 1.500**, no 1,5; «1,234.50» y «1.234,50» se leen bien. _frontend_
- **Temporizador**: borrar el proyecto, devolver un hijo a la madre o convertir el subproyecto donde cuenta ya no pierde las horas; «Borrar datos de este navegador» lo para; cambia de idioma al momento. _frontend_
- **Modo visor de la gestoría**: sin papelera ni «Deshacer» que no guardarían nada. _frontend_

### 🔧 Cambiado
- **Las estadísticas de uso vienen desmarcadas**: solo se envían si la persona las marca al crear la cuenta o en Configuración. _frontend_
- Test en `test/revision.mjs`.

---

## 2026-11-20 — Temporizador y proyectos hijo

### ✨ Nuevo
- **Temporizador**: un botón ▶ siempre a la vista en el menú (también en el móvil). Lo pulsas, eliges proyecto (o subproyecto) y cuenta; al pararlo crea la entrada de horas con su fecha y su hora de inicio, y el aviso trae «Editar» para poner la nota. En la ficha del proyecto y en el calendario hay un «▶ Empezar» de un toque. Guarda la hora en que empezó, así que **sigue contando si recargas o cierras la pestaña**. Es de ese navegador: no se sincroniza entre dispositivos (las horas apuntadas, sí). Menos de un minuto no apunta nada; más de 12 horas seguidas se apuntan igual, con un aviso que no se va solo por si se te olvidó pararlo. _frontend_
- **Proyecto hijo**: en cada subproyecto, «Convertir en proyecto». Pasa a ser un proyecto aparte, hijo del original, con su importe y sus horas, para **facturarlo por separado con su propio número**. La base de la madre baja en ese importe, así que ni el 303, ni el 130, ni las horas cuentan nada dos veces. La ficha de la madre enseña sus hijos y la suma de todos (horas, base, facturado y cobrado); en Proyectos, los hijos salen debajo de ella. El presupuesto sigue apuntando a la madre: al aceptarlo, la línea de ese subproyecto pone el importe en el hijo. Un solo nivel; no se puede con la madre ya facturada; un hijo sin factura ni cobros puede «Volver a subproyecto». Importar y fusionar dispositivos lo tratan como un proyecto más. _frontend_
- Tests en `test/temporizador.mjs` y `test/proyecto-hijo.mjs`.

---

## 2026-11-20 — Cuentas: borrar la tuya, gestoría sin acceso a cuentas borradas y límites

### ✨ Nuevo
- **«Borrar mi cuenta»** en Configuración → Cuenta: la borras tú, con tu contraseña, sin tener que escribir a nadie. Se cierra al momento y se elimina del todo a los 30 días. Los datos del navegador no se tocan. _frontend + backend (`DELETE /v1/account`)_

### 🔒 Seguridad (backend)
- **Al borrar una cuenta, su gestoría deja de poder ver su copia y de enviarle cambios en ese mismo instante** (antes seguía leyéndola 30 días). Vale también para las cuentas borradas antes de este arreglo.
- **Inicio de sesión**: además del límite por conexión, hay un límite de intentos por cuenta (120 por hora), para frenar a quien pruebe contraseñas desde muchos sitios a la vez. Las direcciones IPv6 se agrupan por /64.
- **Estadísticas de uso anónimas**: el servidor solo acepta la lista fija de 27 acciones que manda la app y escribe una sola línea por visita y día (antes, hasta 51 por llamada: con unas 10 IPs se agotaba la cuota diaria de la base de datos y dejaba de funcionar el login para todos). El texto de la app dice ahora «por día y por visita».
- Tests en `trackr-api/test/regresion.mjs` (Worker real sobre SQLite real).

### Al desplegar el backend (a mano, en este orden)
1. `npx wrangler d1 execute trackr-db --remote --file scripts/migrate-usage-fila.sql` (una sola vez, justo antes del deploy)
2. `npm run deploy`
3. `npx wrangler d1 execute trackr-db --remote --file scripts/drop-verifactu.sql` (borra la cola de VeriFactu; no se puede deshacer)

---

## 2026-11-20 — Móvil y uso: avisos, ayuda, un solo «Guardar», teclado y sin conexión

### 🐛 Arreglado
- **En el móvil, los avisos («Instala TRACKR», «Estás viendo el ejemplo») ya no tapan la primera pantalla**: el texto se quedaba en 40 px de ancho, una palabra por renglón (251 px de alto). Ahora el botón baja a su línea. _frontend_
- **El globo de ayuda (ⓘ) se cierra al desplazar y al tocarlo**: se quedaba flotando y caía encima de «Crear», que no se podía pulsar. _frontend_
- **Configuración: cualquier «Guardar» lo guarda todo**. Antes cada bloque tenía el suyo y lo escrito en los demás se perdía sin avisar (el IBAN, por ejemplo). _frontend_
- **Enter ya no pulsa el botón principal si el foco está en «Cancelar»** (creaba el proyecto). _frontend_
- **La app instalada abre sin conexión desde la primera visita**: antes no guardaba nada hasta la segunda, así que instalarla y quedarse sin cobertura daba una pantalla en blanco. Y tras publicar una versión ya no se pueden mezclar archivos viejos y nuevos. _frontend_
- **Números en castellano**: «8,0h» y «227,27 €/h» en vez de «8.0h» y «227.27 €/h»; las horas ya no se redondean a un decimal (1,25 h salía como 1.3). «Deadlines» es «Plazos». _frontend_
- **Notas del proyecto**: conservan la sangría (`pre-wrap`). _frontend_

### ♿ Accesibilidad
- Las ventanas son un `role="dialog"` con su título, el foco entra al abrirlas y vuelve a donde estaba al cerrarlas; una ventana cerrada ya no se alcanza con el tabulador. _frontend_
- **Botones táctiles de 24 px como mínimo** (antes 19×22: 73 de 74 en Facturas no llegaban) y **«Anular» / «Borrar» separado** de ⎙ y ✉. _frontend_

---

## 2026-11-20 — VeriFactu, desconectado y aparcado

### 🧹 Quitado
- **trackr ya no hace nada de VeriFactu**. Decía en la factura «verificable en la sede electrónica de la AEAT» y ponía el QR, pero no se remitía nada; y con la opción activada las facturas subían legibles al servidor (NIF, nombres, importes), en contra de «ni nosotros podemos leer tus datos». Mejor que no exista a que mienta. _frontend + backend_
- Fuera: la sección de Configuración (con su nota interna «TODO/15» a la vista), la firma al emitir, el QR y la leyenda del PDF, el aviso de la rectificativa y el envío a la cola del servidor. La opción queda apagada para todo el mundo. _frontend_
- En el servidor: las rutas `/v1/verifactu/*` ya no existen y la tabla con lo encolado se borra con `scripts/drop-verifactu.sql` (hay que lanzarlo a mano al desplegar). _backend_
- Todo el código está en `aparcado/verifactu/` (en los dos repos), con un LEEME que cuenta qué era y por qué se quitó. No se carga ni se publica.

### Lo que no cambia
- Quien lo tuvo activado conserva sus registros: una factura anulada entonces sigue anulada, y una ya firmada no se puede borrar.

---

## 2026-11-20 — Fiscal sencillo: el céntimo, clientes de fuera, gastos y presupuestos

### 🐛 Arreglado
- **Redondeo del céntimo**: 306,50 € al 21 % daba 64,36 € y es 64,37 €. Fallaban 239 bases al 21 % y casi 2.300 al 10 % (entre 0 y 5.000 €), y los negativos redondeaban al revés. Ahora el medio céntimo sube siempre. Ojo: una factura ya emitida con uno de esos importes puede enseñar un céntimo distinto al de su PDF antiguo. _frontend_
- **El calendario pintaba todos los gastos a 0,00 €** (y el «€/hora real» de Inicio no los restaba): leían un campo que las entradas ya no llevan. _frontend_
- **«€/hora real» ya no cuenta el IVA**: usa el mismo neto que Dineros (lo cobrado sin su IVA, menos los gastos sin el IVA que se recupera). _frontend_
- **Guardar el proyecto ya no borra los días para pagar**: una factura al contado pasaba a vencer a 30 días. _frontend_
- **Aceptar un presupuesto pasa sus importes al proyecto** (y a sus subproyectos): antes la factura salía por el importe viejo. No toca proyectos por horas ni con factura emitida. _frontend_
- **Gastos mensuales**: «+ Este mes» usa el día configurado, no el día en que lo pulsas; y una entrada añadida mirando un mes pasado lleva la fecha de ese mes. _frontend_
- **Ejemplos**: las facturas a la UE ya no citan el «art. 25» (es de entregas de bienes) y la categoría `alquiler_oficina`, que no existía, es `alquiler`. _frontend_

### ✨ Nuevo
- **Cliente de la UE o de fuera**: al elegirlo en un proyecto, trackr propone IVA 0, IRPF 0 y la mención «Operación no sujeta a IVA (art. 69.Uno.1.º Ley 37/1992). Inversión del sujeto pasivo.», en el idioma de la factura. No pisa una mención escrita a mano. _frontend_
- **«Desgravable» viene marcado** en un gasto nuevo. _frontend_
- **Categoría de gasto «Alquiler»** (casilla 0192 de la renta, G12 en los libros). _frontend_
- Test en `test/fiscal-sencillo.mjs`.

---

## 2026-11-20 — No perder datos: coma decimal, fusión, copias, papelera e importar

### 🐛 Arreglado
- **«12,50» ya no se guarda como 1.250 €** (ni «2,5» horas como 25). Los campos de importes y horas eran de tipo número y, según el idioma del navegador, se comían la coma. Ahora son de texto con teclado numérico, se leen con una función propia (`parseNum`: coma o punto) y no dejan escribir letras. También en las calculadoras /303 y /130. _frontend_
- **Juntar dos dispositivos ya no pierde una factura**: si emites en el portátil y apuntas una hora en el móvil, la factura se queda (antes ganaba el último en tocar el proyecto). Y lo que no tenía id (datos viejos, los ejemplos) ya no desaparece al fusionar: 306 entradas de gasto pasaban a 0. Si dos dispositivos emiten el mismo número, sale un aviso que no se va solo, y otro fijo en Facturas. _frontend_
- **Restaurar la copia más antigua funciona**: con las 10 plazas llenas, la copia previa la borraba justo antes de leerla y no restauraba nada. _frontend_
- **Importar y restaurar se paran si no se puede guardar la copia previa** (almacenamiento lleno), en vez de seguir sin red. _frontend_
- **Guardar con el almacenamiento lleno** (pasa antes en Safari): se sueltan copias de seguridad viejas hasta que el cambio cabe, con un aviso. Si ni así, el aviso se queda en pantalla. Con datos dentro, trackr pide al navegador que no los borre por su cuenta. _frontend_

### ✨ Nuevo
- **Papelera de proyectos**: borrar un proyecto lo manda a la papelera 30 días, con sus horas. Se deshace desde el aviso («Deshacer») o desde Proyectos → Papelera. _frontend_
- **Importar avisa en rojo si el archivo cambia una factura ya emitida** (o la quita), con el antes y el después: «1/26: Total 2.968,00 € → 1.060,00 €». También dice qué ajustes de Configuración cambian. _frontend_
- **Todo tiene id**: al cargar, lo que no lo tenga lo recibe (por eso las entradas de gasto de los ejemplos no se podían editar ni borrar). _frontend_
- Test en `test/no-perder-datos.mjs`.

---

## 2026-11-20 — Seguridad: nada de código en los datos, la clave de la gestoría a salvo y CSP

### 🔒 Seguridad
- **Un JSON importado, la copia de un cliente o un cambio de la gestoría ya no pueden colar código**. Antes, una categoría de gasto o un estado de proyecto con HTML dentro lo ejecutaba al abrir Dineros o la ficha. Ahora, al cargar, cada campo se queda con su tipo (número, fecha, color, lista cerrada) en un solo sitio (`D.ensure`), también después de aplicar los cambios de la gestoría; lo que no vale pasa a su valor por defecto. De paso, una lista rota o un cliente sin nombre ya no rompen la app. _frontend_
- **La clave privada de la gestoría sale de los datos**: estaba en claro en el navegador, en cada copia de seguridad y en cada «Exportar JSON», y con ella se descifran todos los clientes de esa gestoría. Ahora vive en memoria y, cifrada, en el navegador; en la nube sigue dentro del blob cifrado. Las cuentas de gestoría que ya existen se arreglan solas al entrar (también sus copias guardadas). Cerrar sesión la borra de ese navegador. _frontend_
- **La gestoría no puede cambiar una factura emitida** (base, IVA, IRPF, número, fecha, anularla ni rectificarla), ni emitir una en nombre de la persona. Sí puede apuntar cobros y editar el resto. En modo visor tampoco se guardan ni se restauran copias de seguridad (se mezclaban los datos del cliente con los de la gestoría). _frontend_
- **CSP y cabeceras**: la página solo puede hablar con su servidor y con la API de trackr, no carga nada de fuera y no se puede meter en un iframe (`_headers`, en Cloudflare). _frontend_
- Tests en `test/tipos-ensure.mjs` y `test/gestor-clave.mjs`.

---

## 2026-11-20 — Números de factura que no se descolocan, y aviso si el NIF está mal

### 🐛 Arreglado
- **«2026/033» ya no acaba como factura «2026/26»**: el número son solo cifras (el «/26» lo pone trackr). Si escribes otra cosa, avisa, dice qué número te toca y no emite nada. Antes se quedaba con el «2026» y el contador saltaba a 2027. _frontend_
- **Volver a pulsar «Factura» en una factura ya emitida no la cambia**: solo vuelve a bajar el mismo PDF. Antes la ventana dejaba cambiar el número y la fecha (la 7/26 de mayo podía pasar a ser la 99/26 de noviembre). _frontend_

### ✨ Nuevo
- **Aviso de huecos y de fechas fuera de orden** antes de emitir: si te saltas números o la fecha es anterior a la de la factura de antes (o posterior a la de después), pregunta antes de seguir. Deja continuar, porque quien empieza a mitad de año arranca en la 33. _frontend_
- **Se comprueba la letra del NIF, NIE o CIF** del emisor y de los clientes de España: si no cuadra, dice cuál sería y pregunta antes de guardar. La ventana de la factura también avisa. _frontend_
- Test en `test/facturas-numeracion.mjs`.

---

## 2026-11-19 — Borrar una factura no enviada; los cobros parciales ya no crecen

### ✨ Nuevo
- **«Borrar factura»** en la ficha del proyecto (y ⌫ en Facturas para las anuladas): la factura desaparece, el proyecto vuelve a estar sin facturar y su número queda libre. Solo la última del año (si no, quedaría un hueco en la numeración), sin firmar en VeriFactu, sin cobros ni rectificativas. Pulsar «Factura» sobre una anulada que cumple eso ofrece borrarla y volver a emitirla con el mismo número. Test en `test/facturas-borrar.mjs`. _frontend_

### 🐛 Arreglado
- **Un cobro parcial crecía un 24,7 % en cada recarga** tras editar el proyecto (500 → 623,53 → 777,58…): la migración de cobros de marzo volvía a correr. Ahora solo toca datos de antes de la versión 4. Los cobros parciales ya inflados no se corrigen solos: hay que revisarlos a mano. Test en `test/cobros-migracion.mjs`. _frontend_

---

## 2026-11-19 — Las notas del proyecto respetan los saltos de línea

### 🐛 Arreglado
- **Notas en la ficha del proyecto**: salían en un solo párrafo; ahora se ven con sus renglones, como se escribieron. _frontend_

---

## 2026-11-19 — Importar: se ve qué cambia, sección por sección

### ✨ Nuevo
- **El aviso de importar ya no es el `confirm()` del navegador**: es una ventana con un desplegable por sección (proyectos, clientes, gastos, facturas y, aparte y al final, presupuestos). Dentro, qué entra (+), qué sale (−) y qué cambia y en qué (estado, horas con su diferencia, cobrada…). _frontend_

---

## 2026-11-19 — Presupuestos: se pueden borrar, y se edita todo desde su ventana

### ✨ Nuevo
- **Borrar un presupuesto**: × en la lista y «Eliminar» en su ventana, con aviso antes. Su número queda libre para el siguiente. La marca del proyecto pasa al presupuesto que aún lo incluya, o se quita. _frontend_
- **La ventana de editar lo cambia todo**: también el número (avisa si ya existe ese año) y el estado; aceptarlo desde ahí activa los proyectos potenciales, igual que el ✓. El cliente no se cambia. _frontend_
- **En la lista, × ya no rechaza**: borra, como en gastos y clientes. Rechazar pasa a ser ⊘. _frontend_

---

## 2026-11-19 — Subproyectos: un proyecto, varias partes con su importe

### ✨ Nuevo
- **Subproyectos** en un proyecto «Desde base»: al editarlo, filas nombre + importe («+ subproyecto»). Si hay alguna, la base del proyecto es la suma y ya no se teclea; con la factura emitida no cambia. Se guardan en `p.subproyectos: [{ id, nombre, base }]`; un proyecto sin ellos sigue igual. _frontend_
- **Presupuesto con una línea por subproyecto** (`{ pid, subId, concepto, base }`), con su nombre y su importe, editables como siempre. Los presupuestos ya guardados con varias líneas del mismo proyecto y sin `subId` se abren y se editan igual que antes. _frontend_
- **Horas por subproyecto**: al apuntar o editar una hora (ficha y calendario) se elige el subproyecto, opcional (`subId` en la hora). La ficha enseña importe, horas y €/h de cada uno, y las horas «sin asignar». Borrar un subproyecto deja sus horas sin asignar. _frontend_
- **Qué incluye cada subproyecto** (`descripcion`, opcional, una cosa por línea): se escribe bajo el nombre al editar el proyecto, sale en la ficha y pasa a la línea del presupuesto como «nombre: qué incluye». _frontend_
- **En la ventana del presupuesto** los subproyectos salen bajo el nombre de su proyecto y metidos hacia dentro, para no confundirlos con los proyectos del cliente. _frontend_
- Textos en es/en/ca; al fusionar dispositivos los subproyectos se unen por id, como las horas. Test en `test/subproyectos.mjs`. _frontend_

---

## 2026-11-19 — Avisa antes de cerrar una ventana con cosas escritas

### ✨ Nuevo
- **Clicar fuera de una ventana o pulsar Escape ya no tira lo escrito sin preguntar.** Si has tecleado o elegido algo (nuevo proyecto, horas, gasto, cliente…), pregunta «¿Cerrarla y perderlas?». Vacía, se cierra como siempre; Cancelar y Guardar no preguntan. Cerrar la pestaña con una ventana a medias también avisa. Al volver de editar el cliente desde el proyecto, el aviso sigue (es/en/ca). _frontend_

---

## 2026-11-18 — «Desde total»: primero se quita el IVA, luego el IRPF

### 🐛 Arreglado
- **«Desde total» calculaba la base mal** (lo vio la gestoría). Dividía el total entre (1 + IVA − IRPF), tomándolo como lo que llega al banco; ahora el total es el **precio con IVA**: base = total ÷ (1 + IVA), y el IRPF sale de esa base. 1.210 € con 21 % y 15 % → base 1.000, IVA 210, IRPF 150, cobras 1.060 (antes: base 1.141,51). El campo pasa a llamarse «Total con IVA (€)», y la ayuda y la guía lo explican así (es/en/ca). _frontend_
- **Las facturas ya emitidas no cambian**: se quedan con la base de entonces, que es la que se envió y se declaró. Las nuevas llevan `facturacion.totalConIva`; una sin emitir la recibe al recalcularse. Test en `test/desde-total.mjs`. _frontend_
- **Ejemplos**: la factura de CaixaBank de Dani usa el cálculo nuevo; las otras dos se quedan como emitidas antes del arreglo. _frontend_

---

## 2026-11-17 — Presupuestos (serie P, validez, sin cuenta) y días para pagar por factura

### ✨ Nuevo
- **Serie P por año** (P1/26, P2/26…; vuelve a P1 cada enero, como las rectificativas R). Antes un presupuesto podía salir «11/26» igual que una factura. Los antiguos con número suelto se quedan como están. Número repetido en el mismo año: aviso y no se crea. _frontend_
- **Validez** al crear y editar (30 días por defecto): el PDF dice «Válido hasta». _frontend_
- **El PDF del presupuesto no lleva la cuenta bancaria** y dice «Este documento es un presupuesto, no una factura». _frontend_
- **Editar un presupuesto**: se pueden añadir y quitar proyectos del cliente. _frontend_
- **Días para pagar en cada factura**: campo nuevo al generarla, con los de Configuración por defecto. Se guardan en la factura (`facturacion.diasPago`): el aviso de vencida, la lista y el recordatorio usan los suyos, y volver a bajarla no los cambia. _frontend_
- **PDF: el plazo va abajo, con la forma de pago** («Pagar antes del 17/12/2026» en vez de «Vencimiento» junto a los datos de la factura); en el presupuesto, «Válido hasta» también va abajo. _frontend_
- **Ejemplos** con la serie P y validez de 30 días. _frontend_
- **Tarjeta de proyecto sin horas**: «??? €/h» en vez de nada. _frontend_
- **Fechas en la tarjeta de proyecto**, abajo a la derecha y pequeñas: «sep 26 → oct 26» en completados y abandonados, «desde sep 26» en activos y recurrentes, nada en potenciales; en el Tablero, al final de la línea de horas e importe. Si falta el inicio, la primera hora apuntada; si falta el cierre, la fecha de la factura o la última hora. _frontend_
- **Título dentro del PDF** (factura, rectificativa y presupuesto): «Factura 14/26 · cliente», con autor y asunto. La pestaña del navegador y Vista Previa lo enseñan en vez del nombre del archivo. _frontend_

### 🐛 Arreglado
- **Total de la lista** en presupuestos pasados de las marcas antiguas: cada línea con el IVA y el IRPF de su proyecto, no los del primero (mary garlic marcaba 1548,80 € en vez de 1515,20 €). _frontend_

---

## 2026-11-10 (cierre) — Últimos arreglos de la auditoría

### 🐛 Arreglado
- **Días que quedan (Inicio)**: la semana del cambio de hora decía «2 días» siendo mañana, u «hoy» con un deadline vencido ayer (`Math.ceil` sobre medianoches de 23/25 h → `Math.round`); «Ayer» es el día de calendario anterior. _frontend_
- **303 a céntimos**: el resultado, la compensación y el saldo a compensar se redondean; los restos de coma flotante ya no dejan una casilla 110 «con saldo» de 0,00 €. `roundMoney` ya no devuelve −0 (se pintaba «-0,00 €»). _frontend_
- **Copias de seguridad**: las que pone el sistema (fusión entre dispositivos, ops de la gestoría, entrar con la cuenta) se sustituyen si la anterior es de hace menos de 10 min, y al sobrar se va primero la más vieja de ellas: la del día y las manuales ya no se pierden. Test `test/historial.mjs`. _frontend_

### 🧹 Limpieza
- Un solo `downloadFile()` en `utils.js` para las cuatro descargas (JSON, copia, libros, código de recuperación). _frontend_

---

## 2026-11-10 (noche) — Factura emitida bloqueada, anular sin VeriFactu, textos a lang.js

### ✨ Nuevo
- **Factura emitida: importes bloqueados** en la ficha de edición, con aviso que manda a «Rectificar» (las horas se siguen apuntando). Al guardar, los importes de una factura vigente no cambian. _frontend_
- **Anular sin VeriFactu**: el botón de Facturas funciona siempre; sin registro VeriFactu la anulación queda marcada en el proyecto (`facturacion.anulada`), sale de impuestos y su número sigue gastado. _frontend_
- **Rectificativas en la lista de Facturas**, debajo de su factura, con su PDF. _frontend_
- **Columnas plegadas del tablero** más legibles (más anchas, nombre más grande). _frontend_
- **Ejemplos**: cada uno tiene una rectificativa coherente con su historia (Marina −500 €, Ana +500 €, Dani −600 €). _frontend_
- **TODO/33**: preguntas para la gestoría (% de difícil justificación por año, IVA 0 % exenta, traducción literaria, cobros sin factura) e ideas (varias facturas por proyecto). _docs_

### 🐛 Arreglado (revisión íntegra del día)
- **«Borrar datos de este navegador» no descargaba la copia** (abría el modal de exportar y borraba a los 300 ms): ahora descarga el JSON antes, y deja `trackr_data_broken` en paz. _frontend_
- **Editar un proyecto con la factura anulada le quitaba la anulación**; y la factura de un proyecto anulado ya no se puede volver a generar con el mismo número. _frontend_
- **Libros registro**: una rectificativa de un año distinto al de su factura sale en el libro de su año. _frontend_
- **Editar una entrada de gasto antigua** conserva su tipo de IVA (antes tomaba el actual del gasto). _frontend_
- **Ops del gestor**: `rectificativas`, `cobros` y `entradas` tienen que ser listas de objetos (una mal formada dejaba la app sin pintar). _frontend_
- **Fusión entre dispositivos**: una hora, entrada de gasto o cobro borrado deja una lápida en la auditoría y ya no vuelve del otro dispositivo. Test en `test/sync-resume.mjs`. _frontend_
- **Contador de facturas**: importar o volver a descargar una factura de un año anterior ya no lo mueve (`D.bumpFacturaNum`, una sola regla). _frontend_
- **Tablero**: mover una tarjeta pasa por `D.up` (queda en la auditoría y la fusión lo respeta). _frontend_
- **`/v1/usage`**: solo categorías `nav`/`action`, acciones y etiquetas cortas en minúscula, cuerpo ≤ 16 KB, y el cron borra lo de más de 180 días. _backend@6565402 (desplegado)_

### 🧹 Limpieza
- Los textos que vivían dentro de `app.gestor.js`, `pwa.js`, `gestor-ops.js` y las secciones de historial y copias de `app.config.js` pasan a `lang.js` (prefijos `gst.`, `pwa.`, `gops.`, `audit.`, `hist.`): 102 claves por idioma, ya cubiertas por la comprobación de idiomas. Gastos recurrentes: la etiqueta «Importe base» pasa a «Total de cada factura» (es lo que guarda). _frontend_
- El modo editable del widget del tablero **se queda**: es lo que lo hace reutilizable en otras webs.

---

## 2026-11-10 (tarde) — Rectificativas, numeración por año, «i» de ayuda y estadísticas de la beta

### ✨ Nuevo
- **Rectificar una factura emitida**: botón «Rectificar» en la ficha. Se pone la base correcta y se crea una rectificativa por diferencias (serie R por año: R1/26…), con su PDF («Factura rectificativa», referencia y motivo). Cuenta con signo en el 303/130/390 del trimestre de SU fecha y en el libro de expedidas (tipo R1); el pendiente de cobro y el €/h la tienen en cuenta. La factura original no se toca. No se envía a VeriFactu (avisa). Test en `test/facturas-estado.mjs`. _frontend_
- **Numeración por año**: en enero la factura propone el 1 (1/27); el número repetido se mira dentro del año; al fusionar dispositivos gana el año más reciente. _frontend_
- **«i» de ayuda** (clic, también en móvil): devengo en la fecha de la factura y en los títulos del 303/130; qué es una rectificativa; qué se comparte en las estadísticas. _frontend_
- **Resumen al importar**: el aviso dice cuántos proyectos, clientes y gastos se añaden, desaparecen o cambian, y la diferencia de horas. _frontend_
- **IVA de un gasto**: al cambiarlo, pregunta si es solo para lo nuevo o una corrección de las entradas anteriores (recalcula su IVA con la misma base). Una cuota con el tipo a 0 % toma el tipo de los importes (303 y libros coinciden). _frontend_
- **Estadísticas de uso anónimas** (beta), activadas por defecto: qué pantallas y botones se usan, sumadas por día, sin usuarios ni contenido. Casilla en el registro («trackr aún está en desarrollo…») y en Configuración; resumen en `/admin` → Uso. Endpoint `POST /v1/usage` + `GET /v1/admin/usage` y tablas `usage_events`/`usage_sessions` (`scripts/migrate-usage.sql`, aplicada y desplegada en producción). _frontend + backend@39bdbef_

### 🐛 Arreglado
- **«i» de ayuda en 27 sitios**: IVA % e IRPF % del proyecto, modos de facturación, excepción IVA, cobro en una hora, neto, €/h, interno/recurrente, fecha del cobro, nº de factura, zona fiscal y NIF del cliente, desgravable, IRPF del proveedor, proveedor extranjero, tipo y fecha del gasto, deducciones, 303 y 130, VeriFactu, 5 % de difícil justificación, copias de seguridad, alcance y huella de la gestoría. _frontend_
- **Calculadoras /130 y /303** usan las mismas fórmulas que la app (`F.casillas130`, `F.compensar303`); comprobado con 10.000 casos al azar (`test/calculadoras.mjs`) y con los datos de los tres ejemplos y uno real (resultados idénticos). _frontend_
- **Guía**: decía que los impuestos se prorratean por la fecha del cobro (falso: van por la fecha de la factura); y el ejemplo «IVA 4 % — traducción literaria» pasa a «consulta a tu gestoría». _frontend_

---

## 2026-11-10 — Auditoría: arreglos de dinero, datos y seguridad; columna Recurrente

### ✨ Nuevo
- **Columna «Recurrente»** a la izquierda del tablero (plegada por defecto) y grupo aparte en la lista: los activos marcados como recurrentes ya no se mezclan con lo que está en curso. Arrastrar a Recurrente marca el proyecto; a Activo, lo desmarca. Las columnas plegadas se recuerdan por navegador y el botón de plegar se ve siempre. _frontend_
- **Ordenar Proyectos**: Reciente (por defecto), Más horas o Nombre A–Z, en lista y tablero. _frontend_
- **Aviso de modelos solo cuando toca**: del día 1 del mes siguiente al trimestre al último día; naranja los 5 últimos; con la fecha límite para domiciliar; el plazo que cae en fin de semana pasa al lunes (T4 2026 → 1 feb 2027); en enero dice «303, 130 y 390». Deadlines va antes. _frontend_
- **Textos de sincronización** más claros: «Guardado aquí · sube en breve» → «Subiendo a la nube…» → «En la nube · vN». La subida espera 10 s (antes 30). _frontend_
- **Fuentes propias** (Outfit y DM Mono en `fonts/`, `css/fonts.css`): fuera Google Fonts en todas las páginas. _frontend_

### 🐛 Arreglado
- **Factura anulada**: ya no cuenta en 303, 130, 390, libros registro ni avisos de cobro. _frontend_
- **Factura por horas emitida**: la base se congela; las horas que se sigan apuntando solo cuentan para el €/h. _frontend_
- **Cobros parciales** que suman el total exacto marcan la factura pagada (redondeo a céntimos). _frontend_
- **IVA de un gasto**: cada entrada conserva su tipo; cambiar el del gasto ya no reescribe trimestres pasados. _frontend_
- **Datos ilegibles al arrancar**: se apartan en `trackr_data_broken` con aviso, en vez de empezar de cero encima. Un import que falla a medias no se queda en memoria. _frontend_
- **Sincronizar entre dispositivos**: al fusionar, las horas, entradas de gasto y cobros de los dos lados se conservan (antes ganaba un lado entero). Pestañas abiertas a la vez comparten la versión (sin choques en cada subida). Tiempo límite de 30 s por petición (antes podía quedarse «Sincronizando…» hasta recargar). Doble conflicto en «Sincronizar ahora» reintenta en vez de bajar la nube encima. _frontend_
- **Gestoría en modo visor**: una subida ya programada no puede meter los datos del cliente en la cuenta del gestor. _frontend_
- **Seguridad**: fechas, horas, números y claves de idioma desconocidas se escapan antes de ir a la página; las operaciones del gestor se validan (ids, tipos) y se deshacen si traen algo raro; el panel de admin no mete el email en el onclick. Tests `test/gestor-ops.mjs`, `test/facturas-estado.mjs`. _frontend_
- **Importar** pide confirmación y guarda una copia antes; **Borrar datos de este navegador** descarga antes una copia y borra también las copias locales y la cuenta recordada. **0 días de pago** se respeta (antes pasaba a 30). _frontend_

### 🧹 Limpieza
- Fuera 14 textos sin uso (×3 idiomas), los nombres de tema que nadie leía, y formateadores repetidos (`fmtMoney`, fecha-hora, fecha local). _frontend_

---

## 2026-11-10 — Proyectos por reciente y aviso sin sesión

### ✨ Nuevo
- **Proyectos ordenados por reciente.** En la lista y en el tablero, cada estado va de la última hora apuntada (hasta hoy) a la más antigua; los proyectos sin horas, al final. Antes la lista iba por total de horas y el tablero por orden de creación. _frontend_
- **El tablero cabe en pantalla.** Las columnas se reparten el ancho (entre 190 y 360 px) en lugar de medir 264 px fijos, y las vacías ocupan la mitad; solo hay scroll lateral si no caben. En móvil, igual que antes. _frontend_
- **Aviso al guardar sin sesión.** Si este navegador recuerda una cuenta pero no has entrado, cada guardado con cambios por subir muestra un aviso («Guardado solo en este navegador: se subirá cuando entres») con «Entrar» y «No avisar más en esta sesión» (vale hasta cerrar la pestaña). Nunca apila más de uno. Los toasts aceptan botones. _frontend_

---

## 2026-10-20 — Tablero por estado y tickets con varios tipos de IVA

### ✨ Nuevo
- **Varios tipos de IVA en una misma entrada de gasto.** Un ticket mixto (papelería al 21 % y 4 %) se registra como una sola entrada: arriba van la base y el IVA totales (lo que pide el 303) y el checkbox «Varios tipos de IVA» despliega debajo una fila por tipo; con él activo, base, IVA y total se calculan desde las filas. En «Tipo de IVA» hay además la opción «Mixto (varios tipos)», que marca ese checkbox (y al revés). El 303 reparte cada línea en su tipo y los libros registro sacan una fila por tipo con el mismo número de factura, como pide la plantilla de la AEAT. Las entradas de siempre no cambian. Test: `test/gastos-desglose.mjs`. _frontend_

- **Modelo 390 (resumen anual de IVA)** en Dineros → Fiscal con el periodo en «Año», en el sitio de la tarjeta del 303: devengado y deducible por tipo con sus casillas (01-06, 190/191, 603-606…), adquisiciones intracomunitarias de servicios (545-552, 587-638), totales 33/47/48/49/64, resultado 65, liquidación anual (84, 85 compensación de años anteriores, 86), resultado de las liquidaciones (95 ingresado, 97 a compensar en el último periodo, 662 pendiente del año) y volumen de operaciones (99, 103, 110, 108). Con botón «Copiar casillas». Perfil: régimen general, servicios, territorio común; datos estadísticos (IAE), bienes de inversión y modificaciones de bases quedan a mano. Contrastado con la estructura del 390 de 2025 presentado. Test: `test/modelo-390.mjs`. _frontend_
- **El 303 separa el saldo a compensar** en «de años anteriores» y «del año» (mismas casillas 110/78/87; lo necesita el 390 para la 85 y la 662). _frontend_

- **4T: compensar o pedir devolución.** Cuando el último trimestre deja saldo de IVA a favor, el 303 de Dineros ofrece «A compensar» (lo habitual, pasa al 110 del 1T siguiente) o «Pedir devolución» (casilla 73 del 303, 98 del 390, y el año siguiente arranca en cero). Se guarda por año en Configuración fiscal. _frontend_

### 🐛 Arreglado
- **Seguridad: identificadores validados** al importar un JSON y al abrir los datos de un cliente desde una cuenta de gestoría. Los ids acaban en atributos `onclick`; uno con comillas podía ejecutar código en el navegador de quien abre los datos. Ahora solo se admiten `[A-Za-z0-9_-]` y la carga se rechaza si hay alguno raro. Test `test/ids.mjs`. _frontend_
- **Número de factura único**: generar una factura con un número que ya usa otro proyecto avisa y no genera. **No se puede borrar un proyecto con factura vigente** (anúlala desde Facturas) **ni un cliente con facturas**. Test `test/facturas-guard.mjs`. _frontend_
- **Sync entre dispositivos: lo borrado ya no resucita y gana la edición más reciente.** Al fusionar (conflicto o «combinar»), la auditoría que ya viaja en el blob hace de reloj por registro: un «borrar» posterior al último toque de ambos lados elimina el registro, y si los dos lo editaron gana el que lo tocó más tarde (antes ganaba siempre la copia local). Límite: la auditoría guarda 500 eventos. Etapa C de la ficha 31. _frontend_
- **El «Neto» de Info y Dineros** restaba el IVA de los cobros pero no devolvía el IVA deducible de los gastos: un gasto de 121 € restaba 121 aunque 21 vuelvan por el 303. Ahora suma el IVA deducible de los gastos desgravables de proveedor español. _frontend_
- **Facturas «desde total»**: la cuota de IVA absorbe el céntimo de redondeo para que base + IVA − IRPF sea exactamente el total impreso; el 303 y los libros ya no pueden bailar un céntimo con la factura. _frontend_
- **Dineros abre en el último periodo con datos** cuando el mes de hoy está vacío (ficha 30): en los primeros días de un trimestre el 303 salía a cero y parecía «no declarado». _frontend_
- Fuera `customer-journey.html` (la demo suelta del widget kanban editable: ya no existe el journey editable en la app). _frontend_
- Modelo 130 con test propio (`test/modelo-130.mjs`: casillas 05, 13 y 15 con dos trimestres negativos). Las entradas de gasto dejan de escribir el campo duplicado `cantidad` (se sigue leyendo en saves viejos). _frontend_

### 🔧 Cambiado
- **El Tablero de Proyectos va por estado.** Las columnas son los cinco estados (Potencial, Activo, Pausado, Completado, Abandonado) y arrastrar una tarjeta cambia el estado del proyecto; soltarla en Potencial sin presupuesto ofrece generarlo. Desaparecen las «fases de producción» editables (y la etiqueta «Fase» en ficha y tarjeta): duplicaban el estado y en la práctica casi ningún proyecto tenía fase. Los saves conservan `journey`/`journeyStage` sin leerse. _frontend_

### 🐛 Arreglado
- **Tres guardas de facturación.** El modal de factura rechaza un número ya usado por otro proyecto (también si estaba anulada: su número no se recicla); no se puede borrar un proyecto con factura emitida sin anular (se anula desde Facturas); y no se puede borrar un cliente con proyectos facturados, para que la factura no pierda nombre ni NIF. Test: `test/facturas-guard.mjs`. _frontend_
- **Ids con comillas en datos de fuera.** Un JSON importado, o los datos de un cliente abiertos desde la gestoría, con un id tipo `x'); …` podían ejecutar JS al interpolarse en los `onclick`. Ahora se rechaza la carga si algún id no es `[A-Za-z0-9_-]{1,64}` (`badIds` en `utils.js`, comprobado en Importar y en «Ver datos» de la cartera). Test: `test/ids.mjs`. _frontend_

---

## 2026-10-19 — Clientes y Facturas en el menú, ejemplos al día

### ✨ Nuevo
- **Clientes y Facturas con vista propia** en el menú, debajo de Dineros. Facturas lista cada factura emitida con número, fecha, cliente y proyecto, total y estado (pagada, pendiente, anulada), y permite volver a bajar el PDF o anularla. Configuración se queda con los ajustes y la parte técnica de VeriFactu. _frontend@c04f752_

- **Journey vive dentro de Proyectos**, como modo «Tablero» junto a «Lista» (se recuerda el último). La fase de producción se ve ahora en la ficha del proyecto y como etiqueta en cada tarjeta de la lista. Al soltar un proyecto en la fase de presupuesto sin tener uno, se ofrece generarlo (nada automático); las tarjetas del tablero muestran «Presupuesto N/AA» si existe. _frontend_
- **Vencimiento de facturas**: Configuración → «Días para pagar una factura» (30 por defecto). Facturas muestra «vence el …» o «vencida hace N días», y la alerta de pendiente de pago en Proyectos dice cuántos días lleva vencida. _frontend_
- **Dineros con pestañas**: el resumen del periodo sigue arriba y debajo se ve una sección cada vez (Ingresos, Gastos o Fiscal con 303, 130 y renta). _frontend_
- **Los presupuestos se guardan.** Hasta ahora solo quedaba el PDF y una marca «N/AA» en cada proyecto; ahora cada presupuesto guarda sus líneas, la descripción y el total, y se lista en Facturas con estado **enviado / aceptado / rechazado**, botón para volver a bajar el PDF (mismo número y fecha) y para marcarlo aceptado (los proyectos del presupuesto que estaban en Potencial pasan a Activo). Las marcas antiguas se convierten en registros al abrir la app: aceptado si el proyecto se activó o facturó, rechazado si se abandonó. No se comparten con la gestoría. _frontend_

- **Editar un presupuesto ya generado** (✎ en Facturas → Presupuestos): fecha, descripción e importes de las líneas; el número no cambia y el total se recalcula. _frontend_
- **Recordatorio de cobro** (✉ en una factura pendiente): copia al portapapeles un texto con número, importe, fecha, vencimiento y días vencida, en el idioma de la factura, listo para pegar en un email. _frontend_
- **La guía interna** cuenta ya el Tablero, los presupuestos guardados, el vencimiento y las pestañas de Dineros. _frontend_
- **Arranque y vuelta** (primera visita y fidelización):
  - **Lista «Para empezar»** en Info: tus datos de emisor → tu primer cliente y proyecto → tu primera hora o factura. Cada paso abre lo que toca y la lista desaparece sola al completarla (o con la ×).
  - **Cuenta de ejemplo honesta**: al cargar a Marina, Ana o Dani aparece una banda arriba («Estás viendo el ejemplo de…») con «Empezar con mis datos», que vacía el ejemplo sin volver a enseñar la bienvenida, o × para quedarse con esos datos.
  - **Próximo plazo del 303/130** en Info («T3 2026: último día mañana»), en ámbar cuando la ventana está abierta; al tocarlo abre Dineros → Fiscal en ese trimestre.
  - **La primera factura** abre una vez una pantalla para poner los datos a salvo: guardar copia JSON, instalar TRACKR o crear cuenta.
  - **Aviso de copia** en Info si no hay cuenta, hay datos de verdad y no se ha exportado en 30 días (o nunca). Exportar lo apaga. _frontend_

- **Cuentas nuevas activas al momento** (opcional): en /admin, junto a «Registro de cuentas nuevas», el ajuste «Activación de cuentas nuevas» (automática o manual). En automática, quien se registra entra y sincroniza sin esperar a que el admin le active; el admin puede desactivarla después. La respuesta del registro no cambia (202, sin filtrar si el email existía): la app intenta entrar justo después y avisa «ya estás dentro», «pendiente de activación» o «si ya tenías cuenta, entra con tu contraseña». _frontend, backend_

### 🐛 Arreglado
- **Modelo 130, redondeo**: cada casilla se redondea a céntimos antes de seguir, como en el modelo oficial. Un 04 de 321,024 daba un 07 de 40,00 donde el presentado decía 39,99. _frontend_
- **Modelo 303, casilla 28**: los gastos sin IVA (cuota de autónomos, recibos, exentos) engordaban la base del IVA soportado sin aportar cuota. Siguen contando en el 130, pero ya no salen en el 303. Detectado contrastando con un 303 presentado. _frontend_

### 🔧 Cambiado
- **El vencimiento sale impreso en el PDF de la factura**, debajo de la fecha (no en el presupuesto). _frontend_
- **En el móvil**, las filas de Clientes y Facturas ponen el nombre en su línea y el resto debajo; antes el estado y los botones se salían de la pantalla. _frontend_
- **Los ejemplos usan las funciones nuevas**: presupuestos numerados en las propuestas y los trabajos grandes, método en cada cobro, notas en algunos clientes y una factura de profesional con retención de IRPF (Marina y Ana). Son cuentas ficticias y se irán ampliando con cada función nueva. _frontend_

---

## 2026-10-14 (tarde) — Menos subidas y versiones de verdad en la nube

Cada entrada del calendario creaba una versión en el servidor (de la v100 a la v200 en una hora), y el servidor solo guardaba las 10 últimas: unos minutos de trabajo. No servía para volver atrás.

### ✨ Nuevo
- **Versiones en la nube** (Configuración → Cuenta): lista con fecha y botón **Restaurar**, desde cualquier ordenador. Se guardan las 10 últimas y, de los últimos 30 días, la última de cada día. Restaurar crea una versión nueva con ese contenido: lo de ahora sigue en la lista y además se guarda una copia en este navegador. _frontend, backend@99ac237_

- **Método de cobro** en cada cobro: transferencia, efectivo, Bizum, tarjeta u otro. Aparece junto al cobro en la ficha del proyecto. Es solo informativo: no cambia ningún cálculo. _frontend_

### 🔧 Cambiado
- **Sesión caducada mientras la pestaña estaba abierta** (24 h sin uso): antes salía «Error de sync» y se reintentaba cada minuto con el token muerto; ahora la copia pasa a bloqueada y el indicador pide volver a entrar. Lo editado sigue guardado en el navegador y se sube al entrar. _frontend_
- **Se sube a los 30 s del último cambio** (antes 2,5 s), y **enseguida al cambiar de pestaña o cerrar**. Cada cambio sigue guardándose al momento en el navegador; lo que no llegue a subirse lo recoge el siguiente inicio de sesión. 5 entradas seguidas = 1 versión. _frontend_
- **No se sube si nada ha cambiado** (antes, cualquier guardado sin cambios creaba una versión idéntica). _frontend_
- **Si una subida falla** (sin red, límite), se reintenta sola al minuto en vez de esperar al siguiente cambio. _frontend_
- **Indicador "Cambios por subir…"** mientras espera; navegar ya no lo tapa con "Sincronizado". _frontend_
- **Tope de 120 subidas por hora y usuario**, como freno si algo entra en bucle. Usando la app no se alcanza. _backend@99ac237_
- **"Borrar datos de este navegador" dice la verdad**: las copias de seguridad y la cuenta en la nube se conservan. El botón rojo ponía "Cerrar sesión" y ahora pone lo que hace. _frontend_

---

## 2026-10-14 — Presupuestos, proyectos que se arrastran y «hola de nuevo»

### ✨ Nuevo
- **Presupuestos por cliente.** Se crean desde el icono 📋 en la lista de clientes o desde el botón "Presupuesto" en el detalle de un proyecto. Cada proyecto marcado del cliente es una línea (concepto e importe editables) y hay una descripción libre para servicios, plazos y condiciones. El PDF tiene el mismo diseño que la factura; si los proyectos llevan tipos distintos de IVA o IRPF, sale una fila por tipo. **No es una factura:** no gasta numeración de facturas, no pasa por VeriFactu y no sale en los libros. Lleva su propio contador, y cada proyecto incluido muestra "Presupuesto N/AA · fecha" en su ficha. _frontend_
- **Arrastrar proyectos entre estados.** En Proyectos, arrastra una tarjeta a otro grupo para cambiarle el estado. Mientras arrastras aparecen también los estados vacíos, y se puede soltar sobre los grupos plegados (Completados, Abandonados). Soltar en Internos o Recurrentes la deja en Activo. Solo funciona en ordenador; en el móvil el estado se sigue cambiando desde el modal. _frontend_
- **"Hola de nuevo" al abrir TRACKR.** Si este navegador recuerda tu cuenta pero no hay sesión, te recibe con tu email y cuatro datos: cuándo se guardó aquí, cuándo se subió desde aquí y **cuándo fue la última subida a la nube desde cualquier dispositivo**, aunque no hayas puesto la contraseña. También avisa si aquí hay cambios sin subir o si la nube tiene algo más nuevo de otro ordenador. Se puede seguir sin sesión. _frontend, backend@b9a09e4_
- **El indicador de la barra ya no desaparece al recargar**: sin sesión pone "Sin sesión · solo aquí" y, al pulsarlo, abre esa pantalla. _frontend_
- **Pase de metadatos por dispositivo** (`POST /v1/device/meta`): el login entrega un pase firmado (HMAC, 180 días) que solo sirve para consultar la versión y la fecha de la última subida. No da acceso a los datos ni permite subir nada; deja de valer si la cuenta se borra o se desactiva. _backend@b9a09e4_
- **Notas libres en el cliente** (al editarlo), como las que ya tenían los proyectos. En la lista de clientes aparece un 📝 y, al pasar el ratón, se ven las notas. **No se comparten con la gestoría** en el alcance fiscal; en "Todo", sí. _frontend_

### 🧹 Por dentro
- Los textos de la cuenta (71 por idioma) pasan de un diccionario dentro de `app.account-ui.js` a `lang.js` con el prefijo `acc.`, así que `checkLangs()` ya los vigila. _frontend_

---

## 2026-10-13 — Entrar ya no pisa lo que hiciste sin sesión

Si editabas con la sesión cerrada o bloqueada (por ejemplo, tras cerrar el navegador), esos cambios se quedaban solo en ese ordenador. Al volver a entrar, la nube los sustituía sin avisar: solo quedaban en Copias de seguridad.

### 🐛 Arreglado
- **Al entrar, TRACKR mira quién tiene lo último.** Si solo cambió la nube, la baja. Si solo cambió este navegador, lo sube. Si cambiaron los dos, pregunta: **fusionar**, **usar la nube** o **usar este navegador**, con la fecha de cada uno. Pase lo que pase, la copia local queda en Copias de seguridad. _frontend_
- "Sincronizar ahora" con conflicto irresoluble ya guarda una copia antes de bajar la nube. _frontend_
- **Dos pestañas abiertas ya no se pisan.** Cada una guardaba su copia en memoria entera y la última en guardar borraba lo hecho en la otra. Ahora, cuando una pestaña guarda, las demás adoptan sus datos. _frontend_
- **Fusionar ya no pierde el journey ni el historial de cambios.** Antes la nube sustituía las tarjetas del journey y la auditoría enteras. Ahora se juntan las de los dos lados. _frontend_

### 🧹 Por dentro
- Cada navegador recuerda en qué versión de la nube se basa su copia y cuándo coincidieron por última vez (`trackr_acct.syncedAt`). _frontend_
- Login, desbloqueo y recuperación comparten un único `_accAfterAuth()` en vez de tres copias. La recuperación ahora también recoge los cambios de la gestoría. _frontend_
- Cerrar sesión dejaba el estado sin `role`. Arreglado. _frontend_
- Check sin red: `node test/sync-resume.mjs`. _frontend_

---

## 2026-09-02 — Gastos con retención de IRPF: por fin se pueden meter

Si tu proveedor te factura con retención (un profesional, el alquiler de la oficina…), hasta ahora no había dónde apuntarla: los números del gasto nunca cuadraban con el papel.

### ✨ Nuevo
- **Retención IRPF % en el gasto** (junto al tipo de IVA) e **IRPF (€) en cada entrada**. El cálculo automático va en las dos direcciones: desde la base salen IVA, retención y total; y si escribes el total de la factura, se desglosa hacia atrás. 265 € + 21% − 15% = **280,90 €**, igual que en tu factura. _frontend_
- **El gasto sigue costando lo que cuesta.** En tarjetas, barras y calendario se cuenta base + IVA: la retención no te la ahorras, la ingresas tú. La entrada lleva una etiqueta `IRPF 39,75 €` con el total real de la factura en el tooltip. _frontend_
- **Libros registro AEAT**: las facturas recibidas ya rellenan "Tipo Retención del IRPF" (AK) e "Importe Retenido" (AL), y el Total Factura descuenta la retención. _frontend_

### 🧹 Por dentro
- **El motor fiscal sale de la vista**: los cálculos del 303 y el 130 pasan de `app.gastos.js` (826 líneas, mitad pintar mitad calcular) a `js/fiscal.js` — objeto `F`, sin DOM, al lado de `billing.js` y `libros.js`. Los mismos números exactos en los tres ejemplos, comparados uno a uno. _frontend_
- **Tres criterios duplicados, ahora uno**: `gastoImporteFiscal()` (base en España, base+IVA con proveedor extranjero) estaba copiado en el trimestral, en la renta y en los libros; `B.desglosarTotal()` recoge el desglose desde el total que estaba escrito tres veces en los modales. _frontend_
- Una versión intermedia avisaba en el resumen fiscal de las retenciones practicadas y del **modelo 111**. Retirado: no aplica a quien no lo presenta. El importe retenido se sigue guardando en cada entrada. _frontend_
- Roadmap y guía interna al día; las specs de las diez primeras features, ya construidas, archivadas en `TODO/hechos/`. _docs_

---

## 2026-07-29 — "network": nadie podía entrar desde tr4ckr.com

Diega intentó iniciar sesión y solo vio un toast que decía `network`.

### 🐛 Arreglado
- **CORS: `tr4ckr.com` faltaba en el allowlist del backend.** El sitio se sirve desde dos dominios pero el servidor solo reconocía `trackr.meowrhino.studio`; desde el alias corto el navegador bloqueaba **todas** las llamadas a la API — login, sync, todo. _backend@3581d05_
- **Los errores de cuenta ya dicen qué pasa.** Se separan el fallo de red real (conexión caída o CORS), el `429` del límite de intentos y el error del servidor, con texto traducido (es/en/ca) en login, desbloqueo, alta, recuperación y cambio de contraseña. _frontend_
- Si se caía la llamada a `/v1/login`, la app decía **"contraseña incorrecta"** aunque la contraseña fuese buena: mandaba a resetear credenciales que estaban bien. _frontend_

---

## 2026-07-19 — Libros registro AEAT: exporta el Excel oficial para tu gestoría (y para Hacienda)

### ✨ Nuevo
- **Exportar → "Libros registro (AEAT)"**: genera el Excel del formato oficial (llevanza conjunta IVA+IRPF, V.18.02.2026) con las pestañas EXPEDIDAS_INGRESOS y RECIBIDAS_GASTOS — el mismo fichero que se importa en **Renta Web, Pre303 y el modelo 130**, y lo que una gestoría pide cada trimestre. Cabeceras y catálogos copiados de la plantilla oficial de la AEAT; conceptos mapeados por categoría (RETA→G45, suministros→GY4, gestoría→G19…), exterior con calificación N2 e ISP marcada, retenciones incluidas. Generado en tu navegador sin librerías ni red. _frontend_
- **Config → Fiscal**: tipo/subtipo de actividad y epígrafe del IAE (van en cada fila de los libros).
- El botón Exportar ahora abre un modal: copia JSON de siempre + libros por ejercicio y trimestre ("hasta 2T", año completo…), siempre acumulado desde el 1 de enero como exige el formato.
- ⚠️ Beta hasta pasar el primer fichero por el validador oficial de la sede (TODO/23).

---

## 2026-07-19 — El registro se abre y cierra desde /admin (sin deploys)

### ✨ Nuevo
- **Interruptor "Registro de cuentas nuevas"** en el panel /admin: un clic para abrir (las cuentas nuevas quedan pendientes de tu activación, como siempre) y otro para cerrar. Sustituye el baile de `wrangler deploy --var` que mordió tres veces en el alta de la beta. El valor vive en D1 (`app_config`) con la variable de deploy como valor por defecto; cada cambio queda en el audit del servidor. _frontend + backend_

---

## 2026-07-19 — Panel de administración como página aparte (/admin)

Salido de la beta con Diego: la gestión de usuarios no pintaba nada dentro de la Configuración personal de manu.

### ✨ Nuevo
- **`/admin`** — página standalone (noindex, fuera del sitemap) con la lista de usuarios: activar/desactivar, pago y borrado, **badge de rol visible** (persona/gestoría — hoy se echó de menos), fechas de alta y último acceso, y pendientes ordenados arriba. Reutiliza la sesión de la app al navegar en la misma pestaña; si no hay sesión, login propio. Cada acción la re-autoriza el servidor (`is_admin`): la página no custodia nada. _frontend_
- En la app queda solo un enlace "Panel de administración →" (visible únicamente para el admin); el bloque de usuarios embebido en Configuración desaparece.
- El toast de activar recuerda el truco descubierto hoy: "que cierre sesión y vuelva a entrar".

---

## 2026-07-19 — Gastos: NIF del proveedor y nº de factura (preparando los libros registro)

### ✨ Nuevo
- **NIF del proveedor** (por gasto) y **nº de factura** (por entrada), opcionales, en los tres modales de gasto. Son los dos datos que le faltaban al futuro export de **libros registro** (TODO/23) — capturarlos desde ya evita rellenar un año hacia atrás cuando llegue. La gestoría con permiso de edición también puede completarlos. _frontend_

---

## 2026-07-19 — Limpieza a fondo: vendors locales, código muerto e i18n huérfano

Pasada de revisión sobre todo el frontend (sin cambios de comportamiento salvo el primero).

### ✨ Mejora real
- **jsPDF y LZ-String vendorizados** (`vendor/jspdf`, `vendor/lz-string`, con SRI como qrcode y argon2): venían de CDN y el service worker solo cachea el propio origen — offline podían fallar los PDFs de factura y las copias comprimidas, contra la promesa PWA. Contenido verificado byte a byte contra dos CDNs independientes. Ya no hay ningún script externo (solo las fuentes de Google, que degradan bien).

### 🧹 Limpieza
- **29 claves i18n huérfanas eliminadas** (×3 idiomas, −87 líneas de lang.js): restos de la vista fiscal antigua (`din.toRefund`, `renta.deductions`…), de la vista Info previa a las tarjetas y de textos de ejemplo sustituidos. Verificado que ninguna se usaba ni dinámicamente (las familias `guide.*`, `theme.*`, `journey.*`, plurales `.one/.other`… se construyen en runtime y se conservan).
- **API CRUD de journey del store eliminada** (10 métodos muertos): desde el refactor al widget, journey muta `D.d.journey` directo; solo `jStages`/`jStage` se usan y se quedan.
- **Tabla de casillas del 303 unificada** en `App._CODES303` (estaba duplicada en el render y en el copiar).
- **`analytics/` fuera del build**: el Worker propio en reserva es código interno; se publicaba entero en el sitio sin motivo.
- MDs: TODO/18 con cabecera de estado, TODO/22 al día (todo desplegado; solo queda el toggle de signups el día de la beta).

Verificado en navegador: 3 idiomas × 7 vistas sin claves crudas filtradas, consola limpia, PDF generado con el vendor local, self-test VeriFactu OK, snapshot de copias OK, build sin `analytics/`.

---

## 2026-07-18 — Gestores: reconciliación del vínculo multidispositivo + guard de esquema

Dos pendientes medios de la revisión de la Etapa B (TODO/21), cerrados antes de la beta.

### 🔴 Fixes
- **El vínculo con la gestoría ya no puede "resucitar" tras un merge multidispositivo**: `reconcileGrant()` valida el grant local contra el servidor tras cada sync (y tras cada pull). Si se revocó desde otro dispositivo se descarta; si el permiso de edición cambió, manda el servidor. Verificado E2E contra el worker real (wrangler dev). _frontend_
- **Guard de deriva de esquema en el alcance fiscal**: si el store gana un campo raíz nuevo, NO se comparte con la gestoría (privado por defecto) y se avisa por consola — quedar fuera de la whitelist pasa a ser una decisión, no una omisión (como le pasó a `audit[]` en su día). _frontend_

### 🧹 Limpieza
- `fmtTs` de Configuración usa `currentLocale()` de lang.js (estaba duplicado el mapeo de locales en dos sitios).
- El traslado del i18n inline de app.gestor.js a lang.js queda aplazado a propósito (víspera de beta; mismo patrón que app.account-ui.js).

---

## 2026-07-18 — Microherramientas públicas: calculadoras /303 y /130 (SEO)

El canal SEO del plan de marketing (TODO/16): dos calculadoras gratuitas sin registro.

### ✨ Nuevo
- **`/303`** — calculadora del Modelo 303 con casillas oficiales: bases por tipo (21/10/4/0 %) con cuota autocalculada editable, soportado 28/29, saldo a compensar 110/78/87 y resultado 46 → 71/72. _frontend_
- **`/130`** — calculadora del Modelo 130 **acumulativa** como el modelo real (casillas 01-19 con la 05, el 5 % de difícil justificación con toggle EDS, minoración 13 y negativos 15). El ángulo diferencial: casi todas las calculadoras online lo hacen mal por trimestre aislado.
- Estado serializado a la URL (cálculos compartibles), copiar casillas, JSON-LD, meta OG, mobile-first, CTA suave a la app y bloque SEO con plazos y preguntas frecuentes. Standalone (una petición, cero JS externo). Añadidas a `build.sh` y `sitemap.xml`.

---

## 2026-07-18 — Fiscalidad exterior: zona fiscal en cliente y gasto, 303 completo y renta desglosada

Cierra la última divergencia de `TODO/20` (la n.º 6): operaciones con la UE y fuera de la UE.

### ✨ Nuevo
- **Zona fiscal** en cliente y en gasto (España / UE con NIF-IVA / fuera de la UE), con ayuda contextual en los modales. _frontend_
- **303 — informativas**: los servicios facturados a clientes UE sin IVA van a la casilla **59** y a los de fuera de la UE a la **120** (obligatorias, no suman al resultado). Solo si la factura no lleva IVA español: una venta B2C con IVA sigue la vía normal.
- **303 — inversión del sujeto pasivo**: los gastos de proveedores extranjeros sin IVA español autoliquidan la cuota — intracomunitarios en **10/11** con deducción en **36/37**, no UE en **12/13** con deducción en **28/29**. Neutro en el resultado (46), como manda el modelo. Un impuesto extranjero tecleado en el campo IVA no se deduce en el 303: cuenta como coste en IRPF.
- **Aviso del modelo 349** cuando el periodo tiene operaciones intracomunitarias (requiere NIF-IVA/ROI).
- **Renta desglosada por casilla**: los gastos se agrupan por su casilla de destino del D1 — 0186 (RETA), 0192 (arrendamientos), 0194 (suministros, con nota del prorrateo de vivienda afecta), 0199 (gestoría), 0200 (seguros), 0208 (amortización) y 0202 (resto) — sumando exacto al 0218.
- "Copiar casillas" incluye todas las casillas nuevas.
- i18n completo ES/EN/CA. Ejemplo `marina_traductora` actualizado: TechBridge (Berlín) como cliente UE, Nordic Health (Oslo) como no UE con el texto legal corregido (art. 69, no art. 25).

---

## 2026-07-05 — Modelos fiscales reales: 130 acumulativo, 303 con numeración oficial y arrastre, renta D1

Investigación previa con fuentes oficiales AEAT/BOE (referencia casilla por casilla en `TODO/20-modelos-fiscales-casillas.md`). El resumen fiscal pasa de aproximación a casillas exactas del formulario.

### 🔴 Fixes (los números que copiabas estaban mal)
- **Modelo 130 ahora es ACUMULATIVO** como el oficial: casillas 01/02/06 desde el 1 de enero, casilla 05 descuenta los pagos de trimestres anteriores (Σ07 positivas), y los negativos se arrastran vía 19→15 dentro del año. Antes cada trimestre se calculaba aislado → mal desde T2. _frontend_
- **Numeración del 303 corregida**: el 21% va en las casillas **07/08/09** (antes 01-03, que son del 4%), y la cuota de IVA soportado corriente en la **29** (antes 30, que es bienes de inversión). _frontend_

### ✨ Nuevo
- **130**: 5% de gastos de difícil justificación (EDS, tope 2.000 €/año) y casilla 13 (minoración 100/75/50/25 € si el rendimiento del año anterior fue ≤ 12.000 €; configurable). El 130 sale ahora más BAJO para casi todo el mundo — antes TRACKR te hacía pagar de más.
- **303**: arrastre de saldo a compensar entre trimestres y años (casillas 110/78/87, resultado 71/72), con saldo inicial pre-TRACKR configurable.
- **Renta (Modelo 100, apartado D1)**: casillas reales 0171/0218/0221/0222/0224 + pagos a cuenta 0599 (retenciones) y 0604 (suma de los 130 del año).
- **Configuración → Fiscal**: rendimiento neto del año anterior, saldo IVA previo, toggle EDS.
- **Criterio unificado**: todo lo fiscal por devengo (fecha factura) y bases sin IVA — antes la renta anual iba por caja y con totales, y no cuadraba con la trimestral.

### 📚 Docs
- `TODO/20-modelos-fiscales-casillas.md` — referencia completa 130/303/renta con fórmulas y fuentes.
- `TODO/15-verifactu.md` — corrección importante: la modalidad "no verificable" exige firma XAdES por registro + log de eventos (el hash encadenado solo no basta); la ruta realista para local-first es la modalidad Verifactu con remisión vía Worker. Deadline autónomos confirmado: 1-jul-2027 (RDL 15/2025).

---

## 2026-06-11 — Repaso a fondo: fixes críticos + accesibilidad

Revisión en profundidad (6 agentes de código en paralelo + recorrido UX/UI en vivo, desktop y móvil). Esta tanda implementa los quick wins críticos y la primera tanda de accesibilidad; el resto queda como backlog priorizado (ver memoria del proyecto).

### 🔴 Fixes
- **Clic muerto en el dashboard** — la tarjeta "€/h real" navegaba a una vista inexistente (`go('din')`) → pantalla en blanco. Ahora abre Dineros. _frontend_
- **XSS por atributo (hardening)** — `esc()` no escapaba comillas, así que `value="${esc(...)}"` permitía romper el atributo (vector realista: importar un JSON ajeno). `esc()` ahora escapa `"` y `'`, cerrando el vector en todos los campos de golpe. _frontend_
- **Tope de cobros** — los cobros parciales no podían superar el total de la factura (antes inflaba el IVA y el bruto del período); avisa al capar. _frontend_
- **Toast "Copiado" honesto** — el código de recuperación solo confirma "Copiado" si el portapapeles tuvo éxito real (antes mentía → riesgo de creer guardado un código irrecuperable). _frontend_

### ♿ Accesibilidad (primera tanda)
- **Barra lateral navegable por teclado** (`role`/`tabindex` + Enter/Espacio) y con `aria-label` traducido es/en/ca — clave en móvil, donde el texto se oculta y solo quedan los iconos.
- **Foco visible** (`:focus-visible`) en inputs, botones y navegación (antes `outline:none` sin alternativa).
- **Toasts con `aria-live="polite"`** → los lectores de pantalla anuncian errores/éxitos (sync, login, import).
- **`<label>` asociados a sus controles** (for/id) en runtime, sin tocar decenas de plantillas.

### ⏳ Backlog del repaso (no implementado)
Modelo 130 no acumulativo (pendiente de decisión: bug vs. simplificación), merge sin tombstones, `H.snapshot()` que falla en silencio antes de un merge, estado de modales disperso, i18n inline triplicado, Verifactu muerto en el árbol, contraste de `--t3`, resto de a11y de teclado (tarjetas/calendario).

---

## 2026-06-11 — Pulido móvil + invitación a instalar la PWA

Tras probar en iPhone (Brave): retoques de la barra lateral en móvil y descubrimiento de la instalación.

### 🐛 UX móvil
- **Footer "Hecho con cariño…" oculto en móvil** — en la barra colapsada de 52px el texto se partía en una columna ilegible; se oculta `.sb-foot` en móvil (se mantiene en desktop). _frontend_
- **Iconos que iOS pintaba como emoji** — la rueda dentada (⚙) de la barra y la rueda/flecha (⚙, ↕) de la Guía salían en color y descompensadas en iOS; render monocromo forzado con el selector de variación de texto `U+FE0E`. _frontend_

### 🟠 Producto
- **Invitación a instalar la PWA** — nuevo `js/pwa.js`: banner descartable arriba del contenido + sección en Configuración + modal de instrucciones para iOS (Safari no dispara `beforeinstallprompt`). Captura el prompt nativo en Android/desktop, detecta si ya está instalada (standalone) y se oculta. _frontend_

---

## 2026-06-11 — UX: login en modal, indicador de sync y copy honesto sobre la nube

Repaso UX/UI tras cerrar la Fase 1. Todo verificado en navegador (desktop + móvil), sin errores de consola.

### 🐛 UX
- **Modal de inicio de sesión dedicado** — "Iniciar sesión" abría toda la pantalla de Configuración con el formulario incrustado; ahora abre un modal propio (entrar / crear cuenta / recuperar / desbloquear), con botón a ancho completo, autofocus y cierre con Escape. Pasa a ser la única superficie de login (el formulario incrustado de Configuración se sustituye por un CTA), lo que además elimina el riesgo de IDs duplicados. _frontend_
- **Indicador de sincronización en la barra lateral** — punto + estado ("Sincronizando…" / "✓ Sincronizado · vN" / "Pendiente" / "Error"), visible en todas las vistas y no solo en Configuración; oculto sin sesión y reducido a un punto en móvil. Hook nuevo `Acc.setSyncListener` + wrapper `syncPush`, sin tocar la lógica endurecida de `push`. _frontend_
- **Icono del botón de cuenta coherente con el estado** — `↺` (recargar, confuso) → `→` entrar / `⊘` bloqueado / `←` salir. _frontend_

### 📝 Copy
- **Mensajería honesta sobre la nube** — el copy seguía diciendo "sin cuenta, sin servidor, sin nube" cuando ya hay sync cifrado opcional (la guía afirmaba algo ya falso). Reescrito en es/en/ca: meta/título (`index.html`) + `welcome.claim` y guía intro/evolución/cómo-funciona/datos (`lang.js`). Nuevo encuadre: local-first y sin cuenta obligatoria; sincronización cifrada de conocimiento cero, opcional. _frontend_

### ⏸ Aparcado
Invitación a instalar la PWA (ya es instalable, falta el botón + instrucciones iOS), i18n del panel admin, aria-labels en la barra, validación en vivo del código de recuperación.

---

## 2026-06-11 — Etapa 2 "redonda", revisión profunda y arranque en producción

Cierre de la **Fase 1** (cuentas + sincronización cifrada en la nube). Todo desplegado y validado en producción con datos reales.

### 🟡 Para abrir a más gente
- **Panel de administración** — listar usuarios (solo metadatos), activar/desactivar, marcar pagado, soft-delete, revocar sesiones. Solo `is_admin` (reverificado en el servidor), con `audit_log` y guardas anti-auto-lockout. _backend@2a625c8, frontend@d7b8a7a_
- **Rate-limiting con Durable Object** (`new_sqlite_classes`, va en plan free) — anti-fuerza-bruta por IP: signup 5/h, prelogin 30/10min, login 15/10min, recover y cambio de contraseña. fail-open. _backend@5164fc0_
- **Merge de conflictos en el auto-sync** — ante un 409, baja la nube y fusiona (union por id, local gana en colisiones; contadores de factura no retroceden; snapshot de seguridad). _frontend@516c104_

### 🟠 Producto
- **PWA** — instalable + offline (manifest, service worker network-first con fallback, iconos 192/512; `build.sh` inyecta el sha de git en el nombre de cache para purgar lo viejo). _frontend@e608ac7_
- **Más categorías de gasto** — de 6 a 12 (cotización, amortización, suministros, gestoría, seguros, transporte) en es/en/ca. Cierra el feedback del primer beta tester. _frontend@0365345_

### 🔍 Revisión adversarial (35 agentes, 6 dimensiones)
29 hallazgos brutos → 21 reales (8 falsos positivos filtrados). Arreglados los claros de alto valor:
- **XSS (high)** — el email de usuario se interpolaba en un `onclick` del panel admin; ahora solo va el `userId`.
- Guard de concurrencia en `push()`, flag anti-reentrada del auto-sync, settings monótonos, self-guard en revoke, body defensivo del DO, rate-limit en cambio de contraseña. _backend@3c4dd30, frontend@5911a84_
- **Documentado como pendiente:** tombstones (borrado fiable multi-dispositivo), fail-open del rate-limit, etc.

### 🐛 UX
- **Login descubrible desde cero/incógnito** — el botón de la barra ahora refleja el estado de cuenta: "Iniciar sesión" / "Desbloquear" / "Cerrar sesión", y lleva al formulario. El "borrar datos de este navegador" se movió a Configuración. _frontend@1ad9562_

---

## 2026-06-10 — Hosting, modularización, y Etapa 1 + Etapa 2 (A/B)

### Hosting
- Migración a **trackr.meowrhino.studio** (Cloudflare Worker con static assets + auto-deploy desde GitHub; `build.sh` genera `dist/`). _frontend@3a963fb, @873f48a_

### Fase 0 (sin backend)
- **Historial de versiones local** (10 copias, anillo, LZString) + botón "+ Añadir hora" en el calendario. _frontend@96aa756_

### Modularización / refactor
- **Backend** de monolito a 5 módulos: `crypto.js`, `http.js`, `sessions.js`, `auth.js` + `index.js` (router). _backend@8304bc5_
- **`app.js` 770 → 269 líneas**: modal de Proyecto → `app.project.js`; Facturas/Verifactu/Cobros → `app.facturas-ui.js`; modales de Gasto → `app.gastos.modals.js`. _frontend@c5539fe, @1ba5bc0, @b188936_
- 5 dedups de helpers (`localDateStr`, `B.totalHoras`, `B.ephColor`, `App._applyPrefs`, `App._segsColor`). _frontend@ddd1093_
- Limpieza: bug del calendario (sumaba `e.cantidad` en vez de `e.total`), código muerto `irpfTotal`, merge de `reports.css`. _frontend@b3d10ca_

### Responsive + hardening previo
- Arreglos responsive en móvil (lista de gastos, texto de Info), guard de Verifactu en `genFactura` (quitaba un warning en cada factura), snapshot de seguridad antes de restaurar el historial. _frontend@15cebd3, @b5edb23_

### Etapa 1 — Auth zero-knowledge (backend)
- Esqueleto (Worker + D1 + KV) → endpoints signup/prelogin/login/account/logout, schema D1, sesiones opacas. Endurecido tras auditoría adversarial (anti-enumeración, validación KDF, nonce↔email, etc.). _backend@f057565, @962fa9d, @7eb9cb9_

### Etapa 2 A/B — Sync + cripto cliente
- **Servidor:** endpoints de sync de blobs (`GET/PUT /v1/blob`, versiones), cambio de contraseña y recuperación 2-fases. _backend@22c728c, @979ebe7, @aa01e0c_
- **Cliente cripto** (`crypto-account.js`): Argon2id (hash-wasm auto-alojado con SRI), HKDF, envelope AES-GCM, código de recuperación. Auditado: **fix crítico** — el email se canonicaliza en el cliente igual que en el servidor antes del AAD (si no, lockout/pérdida de datos). _frontend@83fc2f7, @b6e2f54_

---

## Antes (contexto, mayo 2026)
Gastos recurrentes y asistente modelo 303/130 (#12, #13), split visual del cruce de noche en el calendario, cobros editables, y el material de marketing/deck. Verifactu/SIF quedó **aparcado** (deadline 1 jul 2027).

---

## Aparcado / pendiente
- **Tombstones** para borrado/edición fiables multi-dispositivo (el merge actual puede resucitar borrados; con 1 dispositivo no aplica).
- Refactor "RECOMENDADO": carpetas `js/lib|core|views/`, split de la vista semana del calendario, migración de i18n inline → `lang.js`.
- zxcvbn (medidor de contraseña real), desbloqueo tras recargar sin re-login.
- **Verifactu/SIF**, rotación real de claves, OPAQUE.
