# Cambios

## 0.14.0 (09/12/2026)

Entreno colgado con un vídeo de YouTube encima, informado por el usuario con su registro. El registro no anota ningún error ni ninguna parada, ni un reinicio de la app: sin «Inicio» entre el principio del entreno y el «Entreno a medias descartado al empezar otro» de 22 minutos después. Así que la app no se cerró: se salió de la pantalla del entreno (probablemente con el gesto de volver de iOS, que no pasa por «Salir sin guardar»), se entró otra vez en la sesión y «Empezar», el botón grande de la pantalla, la empezó de nuevo y descartó lo hecho tras la confirmación. La segunda se terminó a los 3 minutos. La causa del cuelgue no se ve en el registro: esta versión anota lo necesario para verla la próxima vez. Esquema 8.

- Con la misma sesión a medias, la pantalla de inicio enseña «Seguir donde lo dejé» como botón principal, arriba en el aviso y abajo en lugar de «Empezar»; empezar de nuevo pasa a un botón de texto. El aviso y la confirmación dicen lo que se pierde (`resumenBorrador`: «llevas 14 series de 30 y 22 min»). Desde el aviso se puede también «Guardar lo hecho» (`useGuardarLoHecho`, el mismo de Hoy). Igual en la bici.
- Marcar como completa (Progreso, Historial; `src/lib/completar.ts`, `marcarCompleta`): en una sesión de fuerza guardada a la que le faltan series o tiempo, apunta lo que faltaba con su objetivo y el tiempo de la sesión entera por tipo de bloque, y calcula las calorías con el peso de ese día. Con Deshacer. No sirve para las pruebas de nivel ni la bici (que se cambia en la misma hoja desde la v0.13.0).
- Esquema 8: las series añadidas llevan `a_mano` y salen como «apuntada después». No se midieron, así que no cuentan para subir de variante (`veredictosSesion`), ni como marca (`mejoresMarcas`, `evolucionEjercicio`, mejoras del mes), ni para las habilidades. Lo anterior no cambia.
- Registro: «Pantalla del entreno cerrada a medias» (sin «Salir sin guardar», con la fase, el paso y los minutos), «Vuelta a la app durante el entreno» con los minutos fuera, «Al abrir, hay un entreno a medias» (distingue un cierre de la app de un cuelgue), «Audio de la app interrumpido por otra app» y los fallos de la voz que no sean cortar una frase para decir otra.
- Vigía de bloqueos en otro hilo (`src/lib/vigilancia.ts`): un worker recibe un latido por segundo y, si deja de llegar 5 segundos o más sin que la app haya pasado a segundo plano, lo anota al volver («La app ha estado bloqueada», con los segundos y la pantalla). Antes, si la app se bloqueaba y se salía de ella antes de que se desbloqueara, no quedaba anotado. Sustituye a la vigilancia del mismo hilo, que queda si no hay workers.
- Pruebas: 390 unitarias (nuevas: completar una sesión, lo apuntado a mano fuera de la progresión y las marcas, el peso de ese día, lo que se pierde al empezar de nuevo y el vigía) y 28 recorridos de navegador (nuevos: salir del entreno con el gesto de volver, entrar otra vez, seguir, terminar y marcar como completa con Deshacer; y un bloqueo de 6,5 segundos anotado por el vigía).

## 0.13.0 (08/12/2026)

Bici con el tiempo, los vatios y las calorías que se quieran, pedida por el usuario. La app sigue proponiendo (los vatios del ritmo cómodo o de la sesión, el tiempo del cronómetro y las calorías estimadas), pero todo se puede escribir a mano, también en una sesión ya guardada. Sin cambio de esquema.

- `Contador` admite `escribible`: la cifra se toca y se escribe cualquier valor entre el mínimo y el máximo; «más» y «menos» van al múltiplo del paso más cercano (de 47 a 50 o a 45). También `disabled`.
- Apuntar bici, al terminar una guiada o la libre y al cambiar una guardada: minutos de 1 a 600 y vatios de 1 a 2.000 (`BICI_MINUTOS` y `BICI_VATIOS` en `src/lib/calorias.ts`). Al terminar, el tiempo viene del cronómetro y se puede cambiar; sin tocarlo, se guardan sus segundos.
- Calorías quemadas (`FilaCalorias`): las de la bici o del reloj. Si se escriben, son las de la sesión (`kcalSesionBici`); vacías, las estimadas con los vatios, que se ven en gris. Antes eran solo referencia: las sesiones anteriores no cambian y se distinguen con `kcalApuntadas` (las kcal de la sesión son las apuntadas). `guardarSesion` comprueba que vayan de 0 a 5.000.
- Sesión de bici guardada (Progreso, Historial): «Cambiar tiempo, vatios o calorías», con Deshacer (`editarBici` en `src/datos/operaciones.ts`). El detalle dice si las kcal son apuntadas o estimadas y, con las apuntadas, enseña también las que salen con los vatios.
- Registro: «Bici guardada» anota si se cambió el tiempo del cronómetro y si las calorías son propias; «Bici cambiada», qué se cambió. Sin cifras de calorías.
- Pruebas: 382 unitarias (nuevas: calorías apuntadas frente a estimadas y `editarBici` con sus límites) y 26 recorridos de navegador (nuevo: escribir minutos, vatios y calorías al apuntar, cambiarlos en el historial y deshacer; la libre con cronómetro cambia el tiempo y apunta las calorías del reloj).

## 0.12.0 (08/12/2026)

Tentempié entre el desayuno y la comida, pedido por el usuario. Esquema 7.

- Momento nuevo `tentempie` («Tentempié»), entre Desayuno y Comida en el registro del día, con su «Añadir», «Igual que ayer» y guardar como comida habitual, como los demás. Hora por defecto al apuntar otro día, las 11:30 (`HORA_MOMENTO`); por la hora, de 11:00 a 12:30 (`momentoDeHora`, antes «Otros»).
- También en el cambio de un apunte (mover de momento), en las comidas habituales y en el texto para Claude, que suma las calorías por momento.
- Esquema 7: el tentempié es un valor más de `Momento`. Lo apuntado antes no cambia (`migrar()` no adapta nada) y una versión anterior de la app no importa un archivo con tentempiés, porque es de un esquema más nuevo.
- Datos de prueba: un tentempié (mandarina o almendras) uno de cada dos días.
- Pruebas: 380 unitarias (nueva: el tentempié en `src/lib/comida.test.ts`, con los datos de prueba cubriendo todos los momentos) y 25 recorridos de navegador (nuevo: orden de los momentos, apuntar en el tentempié y cambiarlo de momento).
- Pruebas de navegador más estables: `configurarComida` espera a que la comida esté escrita en el iPhone (`enDisco`) antes de que la prueba recargue la página. La app enseña cada cambio antes de terminar de guardarlo y, en GitHub, una recarga inmediata podía perderlo: la previsión salía entonces por la báscula y la publicación falló una vez.

## 0.11.1 (08/12/2026)

«Añadir» que no respondía al apuntar un producto recién escaneado, informado por el usuario con su registro. El registro no tiene ningún fallo ni bloqueos: el producto se guardó y la comida se apuntó dos segundos después, al cerrar la hoja con «Listo» (`al_cerrar`), así que el toque en «Añadir» no llegó al botón. Al volver de «Guardar y apuntar», el aviso «… añadido» salía abajo, por delante de la hoja: en el iPhone quedaba pegado encima de «Añadir» y tapaba las cifras del producto, y un toque en la parte de arriba del botón se lo comía el aviso. Sin cambio de esquema.

- Con una hoja abierta, el aviso breve sale arriba, como los avisos de iOS, y no tapa la hoja ni su pie (`.aviso-breve` y `html.con-hoja` en `src/index.css`). Con la hoja arriba por no detectar el teclado (`hoja-arriba`), se queda abajo para no tapar su cabecera.
- «Guardar y apuntar» ya no enseña el aviso «… añadido»: la hoja se abre con el producto, que ya lo dice. Solo sale si además se han borrado fotos de etiquetas.
- La hora y la fecha no suben la hoja (`abreTeclado` en `src/componentes/Interfaz.tsx`): en iOS abren su selector, sin teclado, y la hoja pasaba arriba sin hacer falta («Teclado no detectado: hoja arriba» en el registro al cambiar la hora de un apunte).
- Registro: los toques que se ignoran dentro de una hoja recién abierta (los 450 ms contra los toques repetidos de iOS) quedan anotados, como los de fuera (`donde`), para ver si un toque se pierde ahí.
- Pruebas: 379 unitarias y 24 recorridos de navegador (el del escáner comprueba que al volver no hay aviso encima de la hoja, que la hora no sube la hoja y que el aviso de lo apuntado sale por encima de la hoja).

## 0.11.0 (07/12/2026)

Mejoras de usabilidad 1, 2, 3, 5 y 7 de la propuesta de la v0.7.1, elegidas por el usuario: bici para ver una serie, bici libre con cronómetro, cuenta atrás antes del cronómetro de las pruebas, modo «a dos metros» y bici en horizontal. Sin cambio de esquema.

- Bici para ver una serie (`BICI_SERIES` en `src/lib/bici.ts`): «Capítulo de 25 minutos», «de 45» y «de 60», con fases de 5 a 10 minutos, suaves al empezar y al terminar, y uno o dos tramos de 5 minutos fuertes. Sin voz (los pitidos siguen) y siempre en grande: al volver de la serie se ve la fase, cuánto queda para el cambio, qué viene después y cuánto falta en total. No entran en la rotación de la siguiente sesión guiada; cuentan como bici en la semana y para la prueba de ritmo. En Entrenar, Bici («Para ver una serie») y en Hoy, los días de bici («Para ver una serie, libre o apuntarla», `HojaOtraBici`).
- Bici libre con cronómetro (`BICI_LIBRE`, `/bici/bici-libre`): tiempo en grande, «Pausa» y «Terminar»; al terminar, los vatios medios (propuestos con el ritmo cómodo), las calorías de la bici y cómo ha ido. Se guarda como «Bici a mi aire», igual que la apuntada a mano, y se para sola a las 3 horas (`MAX_LIBRE_MIN`). Con borrador, como la guiada: si iOS cierra la app, Hoy deja seguirla.
- Cuenta atrás de 3 segundos en el cronómetro de las pruebas de nivel (la plancha): al tocar «Empezar», «Prepárate» con un pitido por segundo y uno largo al arrancar. Parar durante la cuenta atrás no suma nada, «Guardar» no se activa hasta que arranca y lo aguantado se cuenta desde ese momento. Los ejercicios por tiempo de las sesiones ya la tenían.
- «A dos metros» (`src/lib/pantalla.ts`, guardado en el iPhone como el tema): nombre del ejercicio, objetivo, repeticiones, relojes y vatios en grande, fondo liso y textos secundarios más oscuros (`.a-dos-metros`). Se cambia con el botón Aa del entreno y de la bici, o en Ajustes, Apariencia. `Contador` admite `enorme` y `Reloj`, un tamaño mayor.
- Bici en horizontal: botón de girar en la bici en marcha (horizontal, horizontal al revés y vertical; `Girada`). Gira la propia pantalla de la app, así que vale con la rotación del iPhone bloqueada; si el iPhone ya ha girado la app (`useApaisado`), se usa la misma pantalla sin girarla. El ritmo y los vatios a la izquierda, el cambio de fase y lo que viene a la derecha, y el perfil de la sesión abajo. El principio y el final de la sesión siguen en vertical.
- Pruebas: 379 unitarias (nuevas: series y libre en `src/lib/bici.test.ts` y `src/lib/pantalla.test.ts`) y 24 recorridos de navegador (nuevos: bici para ver una serie, en horizontal y libre; cuenta atrás del cronómetro y «A dos metros»).

## 0.10.0 (07/12/2026)

Progreso de las calorías, previsión del peso con lo que se come y lo que se entrena, y Progreso y Peso más limpios, pedidos por el usuario. Diseño propuesto con maquetas tras revisar apps del mercado y aprobado por el usuario. Sin cambio de esquema.

- Previsión del peso (`src/lib/prevision.ts`, opción A): kilos a la semana con lo comido (media de los días enteros de los 14 últimos, al menos 5), el gasto sin entrenar (el medido menos los entrenos o, sin él, el de la fórmula) y lo que se entrena (media de 4 semanas; con menos de 14 días de historial, el plan de la semana). 7.700 kcal por kilo, con la adaptación del gasto al bajar (12 kcal al día por kilo perdido). Horquilla con la variación de lo comido semana a semana, más ancha si el gasto sale de la fórmula. Se contrasta con la báscula y avisa si difieren más de 0,2 kg por semana; sin días de comida suficientes, usa la tendencia de la báscula.
- Progreso en tarjetas (`Tarjeta` en `src/componentes/comunes.tsx`): Previsión, Calorías (comido frente a gasto sin entrenar y entrenos, por semana, con la proteína y los ayunos), Entreno (minutos de 8 semanas con el objetivo), Fuerza (las tres mejores marcas de 4 semanas, `mejoresMarcas`) y Logros. El detalle de cada una en su pantalla: `/progreso/prevision`, `/progreso/calorias`, `/progreso/semanas`, `/progreso/historial` y `/progreso/marcas`, con el detalle del ejercicio en `/progreso/ejercicio/:id`.
- Pantalla de la previsión (`src/componentes/Prevision.tsx`): fecha de llegada con horquilla, avance hacia el objetivo, reparto entre comida y entrenos, de dónde sale el balance, objetivo y ritmo necesario, y cómo se calcula. «¿Y si…?» con la comida al día, la bici y la fuerza (`simular`); «Añadir a mi semana» si las sesiones caben.
- Peso: media de 7 días arriba con el cambio por semana, gráfico con la previsión y su banda («1 mes», «3 meses» y «Objetivo»; `GraficoPeso` con `prevision`), tarjeta de la previsión, siguiente hito y una lista con Medidas, Fotos de progreso, Medias por semana y Todas las pesadas, cada una en su pantalla (`/peso/*`). Lo de antes («Con lo que comes», «Lo que aporta el ejercicio», «¿Y si gastara más?» y el plan para llegar) queda en la previsión y en «¿Y si…?».
- Gráfico nuevo `GraficoBalance` (`src/componentes/graficos.tsx`): barras por semana, comido al lado del gasto sin entrenar más los entrenos, con su detalle al tocar. Color nuevo `--serie-base` y etiquetas con halo (`.halo`) sobre las líneas.
- «Analizar con Claude» en una sola hoja: Entrenos, Comida o Todo junto (`textoTodo`, con la previsión del peso si se incluye el peso).
- El resumen del mes como imagen pasa al icono de compartir de la cabecera de Progreso.
- Pruebas: 374 unitarias (nueva: `src/lib/prevision.test.ts`) y 22 recorridos de navegador (nuevo: previsión, «¿Y si…?», calorías, marcas e hitos).

## 0.9.1 (07/12/2026)

Comida que a veces no se guardaba, informada por el usuario con su registro. El registro no tenía ningún fallo: cada «Comida apuntada» llegó a los datos y al disco, y no se deshizo nada. Lo que faltaba no se había llegado a apuntar: con el teclado abierto para escribir la cantidad, «Añadir» quedaba debajo del teclado y lo único a la vista era «Listo», que cerraba la hoja sin apuntar el producto. Comprobado en el simulador con la altura de la pantalla del usuario. Sin cambio de esquema.

- Hoja de añadir (`HojaAnadir` en `src/paginas/Comida.tsx`): «Añadir» va al pie de la hoja, que sube con el teclado, para el producto y para el apunte rápido. La cantidad y el apunte rápido pasan a la hoja (`cantidadValida`, `rapidoValido`).
- «Listo», arrastrar la hoja, tocar fuera o Escape apuntan lo que está en pantalla con su aviso y «Deshacer». Si falta la cantidad, o el nombre o las calorías del apunte rápido, no se apunta y se dice. «Otro producto» sigue volviendo a la lista sin apuntar.
- «Ya apuntado en…»: lo apuntado desde que se abrió la hoja se ve arriba de la lista, con su cantidad y sus calorías; el título lo cuenta y lo deshecho desaparece solo.
- Sin apuntes dobles: la hoja vuelve a la lista antes de guardar, así que «Añadir» y después «Listo» no apuntan dos veces. Una comida habitual sin productos en la lista ya no apunta nada vacío.
- Registro técnico: «Comida apuntada» con `al_cerrar` cuando se apunta al cerrar, y «Hoja de añadir cerrada con algo incompleto».
- Pruebas: 359 unitarias y 21 recorridos de navegador (nuevo: «Listo» con un producto, Escape con un apunte rápido, «Ya apuntado» y cantidad vacía).

## 0.9.0 (07/12/2026)

Escáner, fotos de etiquetas y «Revisar con Claude» (lo previsto para la v0.9.0) y objetivo adaptativo, proyección y análisis de la alimentación (lo previsto para la v0.10.0), juntos a petición del usuario. Esquema 6.

- Escáner de códigos de barras (`src/componentes/Escaner.tsx`, `src/lib/escaner.ts`): cámara trasera a pantalla completa, lectura de la franja central cada 180 ms con zxing-wasm (sin conexión; el lector, unos 950 KB, se carga solo al abrir el escáner y va en la caché de la app). Si no hay cámara o permiso, foto del código o escribirlo, con el dígito de control comprobado (`codigoValido`). Desde «Añadir» en Comida y desde Productos.
- Open Food Facts (`src/lib/openFoodFacts.ts`): única consulta a un servicio externo, solo con el código de barras y con 8 s como mucho. Lo que trae rellena los campos vacíos de la ficha, que se revisa antes de guardar (`rellenar`); nunca se guarda solo. Un código ya guardado, aunque venga con ceros delante (`mismoCodigo`, `productoPorCodigo`), no consulta fuera: en Comida va directo a la cantidad. Uno nuevo abre la ficha y, al guardarla («Guardar y apuntar»), vuelve a Comida con el producto listo para apuntar en el mismo momento y hora (`src/lib/pendiente.ts`).
- Fotos de etiquetas (`src/lib/etiquetas.ts`): si Open Food Facts no tiene el producto o faltan valores, «Foto de la etiqueta» en la ficha. Se guardan en una base aparte (`puchigym-etiquetas`), reducidas a 1600 píxeles, con lo que se sabía del producto (nombre, código y ficha). No van en las copias ni en el archivo exportado. Se borran al pegar la respuesta de Claude que resuelve su producto (tras el aviso con «Deshacer»), al guardar la ficha comprobada con la etiqueta o a mano.
- «Revisar con Claude» (`src/paginas/Revisar.tsx`, `src/lib/revisionProductos.ts`): productos dudosos (kcal que no cuadran con los nutrientes, datos que faltan en lo envasado, solo calorías o de Open Food Facts sin comprobar) o todos los propios, con las fotos pendientes. Texto con el motivo de cada uno y la lista de fotos en orden; se copia el texto y se comparten las fotos, o se abre Claude si no hay fotos. Lo pegado de una etiqueta entra como comprobado (`importarProductos` con `deEtiqueta`).
- «Pegar de Claude»: foto del ticket o de la lista de la compra para pedir a Claude los productos, y «Dar por revisados» cuando Claude no cambia nada. Al volver a la ficha nueva de un código que ya se ha guardado, la ficha enseña el producto guardado.
- Objetivo adaptativo (`src/lib/alimentacion.ts`, método C): con 14 días apuntados enteros (al menos 800 kcal y el 40 % del objetivo) en las 4 últimas semanas y tendencia del peso, el gasto real es la media de lo comido menos lo que dice el peso (7.700 kcal por kilo). Se guarda como factor sobre la fórmula, entre 0,75 y 1,3 (`AjusteGasto`). Comida lo propone si cambia el gasto en 100 kcal o más, como mucho una vez a la semana; nunca se aplica solo. «Ajustar» o «Ahora no», con «Deshacer». No se propone con objetivo a mano y se descarta al cambiar sexo, año de nacimiento, altura o actividad. «Cómo se calcula» enseña la fórmula y el factor.
- Proyección en Peso, «Con lo que comes» (`proyeccionComida`): con 5 días enteros de los 14 últimos, kilos a la semana y fecha de llegada con lo que se come de verdad, frente a lo que daría comer lo del objetivo.
- Progreso: grupo «Comida y ayuno» con las 4 últimas semanas (kcal y proteína de media y ayunos cumplidos) y «Analizar mi alimentación con Claude» (2 o 4 semanas, peso opcional; `textoAlimentacion`): objetivo, medias, momentos, lo más repetido, día a día, ayuno y entrenos. Sin edad, altura ni sexo. Las hojas de Claude pasan a un componente común (`src/componentes/HojaClaude.tsx`).
- Esquema 6: `comida.ajuste` (`migrar()` lo pone a null).
- Registro técnico: cómo se leyó un código (cámara, foto o a mano), el estado de la consulta a Open Food Facts y recuentos de fotos y productos. Nunca códigos, productos, cantidades ni calorías.
- Datos de prueba: 21 días de comidas (antes, 7), para que se vean las semanas, la proyección y el gasto real.
- Pruebas: 359 unitarias (nuevas: `openFoodFacts.test.ts`, `revision.test.ts`, `alimentacion.test.ts`) y 20 recorridos de navegador (nuevos: escáner con el código escrito y Open Food Facts simulado, escáner con la foto de un EAN-13 real, fotos de etiquetas con «Revisar con Claude» y alimentación con datos de prueba).

## 0.8.0 (07/12/2026)

Comida y ayuno, definidos con el usuario, y menú de abajo nuevo, pedido por el usuario («pierdo dónde estaba» y «volver cambia de pestaña»). Esquema 5.

- Pestañas (`src/lib/pestanas.ts`, `src/componentes/navegacion.ts`): cinco pestañas (Hoy, Entrenar, Comida, Peso y Progreso) en una cápsula más grande, sin el resalte que se desplazaba. Cada pestaña guarda su pila de pantallas y su altura: al volver a ella se sigue donde se dejó. «Atrás» y el gesto de volver van a la pantalla anterior de la misma pestaña (`useVolver`), nunca a otra. Tocar la pestaña activa en una pantalla interior vuelve a su raíz y, en la raíz, sube arriba del todo. Ajustes y Apuntar bici se apilan en la pestaña desde la que se abren; el entreno y la bici guiada siguen a pantalla completa. Cambiar de pestaña y volver sustituyen la entrada del historial. Tras dos horas fuera, la app abre en Hoy.
- Modelo (esquema 5, `migrar()` con valores por defecto): `comida` (sexo, año de nacimiento, altura, actividad, ritmo, proteína por kilo, objetivo a mano y supermercados), `productos`, `apuntes`, `habituales`, `ayuno` y `marcas_ayuno`. El archivo exportado y las copias los llevan; el resumen al importar cuenta los apuntes.
- Objetivo (`src/lib/nutricion.ts`): Mifflin-St Jeor por el factor de actividad, menos el déficit del ritmo, con un déficit de como mucho el 25 % y un mínimo de 1.500 o 1.200 kcal; proteína por kilo de peso. Sin las calorías del ejercicio. Formulario en Comida la primera vez y en Ajustes, Objetivo de comida; «Cómo se calcula» en el detalle del día.
- Productos: unos 125 frescos de referencia (`src/lib/frescos.ts`), ficha para darlos de alta o corregirlos con aviso si las kcal no cuadran con los nutrientes, archivado de lo ya usado y pregunta para corregir también lo apuntado. «Pegar de Claude» (`src/lib/pegarProductos.ts`) con instrucciones para copiar, vista previa de nuevos, cambios y errores por línea, y «Deshacer».
- Registro (`src/paginas/Comida.tsx`): días con flechas, tarjeta de calorías y proteína, momentos con hora, hoja para añadir (recientes, favoritos, habituales y todos, con búsqueda, atajos de ración y apunte rápido), «Igual que ayer» por momento, guardar un momento como comida habitual y hoja para cambiar o borrar con «Deshacer». Comidas habituales en `src/paginas/Productos.tsx`.
- Ayuno (`src/lib/ayuno.ts`, `src/paginas/Ayuno.tsx`): sale de lo apuntado, con marcas a mano para empezar, terminar y corregir (`marcarAyuno`, `corregirAyuno`). Anillo, semana, racha, últimos ayunos y protocolo con 14:10 dos semanas y después 16:8. Aviso opcional en el calendario (.ics). La hora en pantalla se pone al día también al cambiar los datos (`useAhora`), para que lo marcado cuente al momento.
- Hoy: tarjetas de comida y de ayuno. Ajustes: grupo «Comida y ayuno». El componente de días de la semana pasa a `comunes.tsx` (`Dias`).
- Registro técnico: solo recuentos (apuntes, productos nuevos y corregidos, errores de línea), nunca productos, cantidades ni calorías.
- Datos de prueba: 7 días de comidas con frescos si la comida está configurada.
- Pruebas: 330 unitarias (nuevas: `comida.test.ts`, `ayuno.test.ts`, `pestanas.test.ts`) y 16 recorridos de navegador (nuevos: pestañas con memoria y «Atrás» dentro de la pestaña, comida, ayuno y «Pegar de Claude»).

## 0.7.2 (07/12/2026)

Pantalla congelada al volver a la app durante la bici, informada por el usuario con su registro (sin errores anotados). Causa probable: en una app instalada en la pantalla de inicio, iOS deja a veces sin respuesta la primera escritura en IndexedDB al volver de segundo plano, sin avisar ni de que termina ni de que falla, a veces durante media hora (WebKit, fallo 315804). «Guardar» esperaba esa escritura sin fin y el final de la bici no tiene otra salida. Sin cambio de esquema.

- Tiempo máximo en la base del iPhone (`src/lib/idb.ts`: `abrirBase`, `ejecutar`, `ErrorTiempo`): 4 s para los datos, 10 s para las copias y 20 s para las fotos. Si iOS no contesta, la transacción se anula (para que no escriba tarde encima de algo más nuevo) y se cierra la conexión. Lo que tarda más de 1,5 s queda en el registro como «Base del iPhone lenta».
- Datos (`almacen.ts`): la lectura al arrancar se reintenta una vez; un guardado sin respuesta se reintenta con una conexión nueva y, si sigue sin respuesta, lo cambiado se queda en la app y se reintenta solo a los 15, 30, 60 y 120 s, además de al salir y volver (`programarReintento`). `cuandoEsteEnDisco` ejecuta lo que espera a que todo esté en el disco.
- Prueba al volver a la app (`latido`): tras más de 20 s fuera, una escritura pequeña en la misma cola, aparte de los datos. Si iOS deja colgada la primera escritura, le pasa a esta y no al «Guardar» del usuario; si no contesta, queda en el registro.
- Guardar la bici, la bici apuntada y el entreno (`intentarGuardar`): el botón dice «Guardando…» y no admite otro toque. Si iOS no deja escribir, la sesión se da por guardada en la app con el aviso «Guardada en la app…» y la pantalla sigue; el borrador se conserva hasta que llega al disco (`borrarBorradorSiEs`), por si iOS cierra la app antes. Hoy no ofrece seguir una sesión que ya está guardada en la app.
- Bici: el borrador lleva el id de la sesión (`BorradorBici.sesion_id`), así que guardarla otra vez al recuperarla no la duplica. Al volver a la app, la pantalla se pone al día enseguida y el registro anota «Vuelta a la app durante la bici» con los minutos fuera.
- Vigilancia de bloqueos (`src/lib/vigilancia.ts`): si la app se queda parada 5 s o más estando a la vista, el registro anota cuánto y en qué pantalla, sin más datos.
- Pruebas: 282 unitarias (nuevas: `src/lib/idb.test.ts`, escrituras sin respuesta en `almacen.test.ts`, borrador con id en `enCurso.test.ts`) y 12 recorridos de navegador (nuevo: bici con la escritura colgada, que se guarda en la app, no ofrece seguir en Hoy y se escribe sola después).

## 0.7.1 (07/12/2026)

Difuminado de la parte de arriba, revisión del comportamiento general y optimización, pedidas por el usuario. Dos revisiones independientes (entreno y bici, y datos y almacenamiento) y una de rendimiento; sus hallazgos, corregidos con su prueba. Sin cambio de esquema.

- Borde de arriba (`#borde-superior` en `index.html`): desde iOS 26, una app web instalada difumina unos 40 puntos bajo la barra de estado cuando el contenido pasa por ahí. WebKit no lo hace si arriba hay un elemento fijo, opaco, de casi todo el ancho, de más de 10 px, sin `backdrop-filter` y que reciba toques. La franja de antes era un `::before` con la altura de `env(safe-area-inset-top)`, que en la app instalada vale 0. Ahora mide al menos 12 px, con el fondo de la app en claro y en oscuro. Solo se puede comprobar en el iPhone.
- Guardado: cada escritura se reintenta una vez con una conexión nueva; si sigue fallando, lo cambiado se queda en la app y se vuelve a intentar al salir y volver a ella (`sinGuardar`, `ErrorGuardado`). «Actualizar» espera a la importación, las fotos y las copias en curso (`src/lib/escriturasEnCurso.ts`) y no recarga si quedan datos sin guardar. `reemplazarDatos` vuelve a lo de antes si no puede guardar.
- Copia «Antes de actualizar» (`copiaAntesDeAdaptar`): al adaptar los datos a un esquema nuevo, antes se guarda una copia de lo que había, sin adaptar. Con datos de un esquema más nuevo que la app (una versión revertida), la app no escribe nada y lo dice.
- Importar: forma mínima del perfil, las sesiones y las pesadas (`problemaDeForma`) y las mismas comprobaciones del perfil que al guardarlo a mano (`comprobarPerfil`). Una foto mal formada se deja fuera sin bloquear el resto; si las fotos no se pueden guardar, los datos vuelven a como estaban y no se importa nada.
- Fotos: miniaturas en un almacén aparte (`miniaturas`, base `puchigym-fotos` versión 2, con las de la v0.7.0 pasadas al abrirla). La cuadrícula y el recuento ya no leen las fotos grandes (`listarFotos`, `contarFotos`, `leerFoto`, `todasLasFotos`). La miniatura sale de la foto reducida y los lienzos se liberan.
- Entreno: en los pasos de cada minuto (EMOM), «Siguiente minuto» apunta las repeticiones. Un paso con cuenta atrás que termina solo suma como mucho su duración (el rato en otra app no cuenta). El botón principal no responde en los 400 ms siguientes a un cambio de paso (doble toque). El cronómetro no arranca en pausa. «Terminar» no suma otra vez el tiempo si la sesión terminó sola mientras se confirmaba. En suave, la hoja de técnica marca la variante elegida y la de hoy.
- Pantalla encendida: no se pide un segundo bloqueo si ya hay uno (la pantalla no se apagaba tras una pausa), y Hoy ya no lo pide al seguir un entreno a medias.
- Entreno y bici a medias: entrar por «Empezar» enseña «Tienes esta sesión a medias» con «Seguir donde lo dejé», y empezar de nuevo pide confirmación (`AvisoAMedias`). «Cerrar» sin historial (app recargada) vuelve a Hoy (`useCerrar`).
- Bici: la prueba FTP y la de ritmo valen si se paran en la vuelta a la calma (`finDeLoMedido`, `pruebaCompleta`). La subida o bajada del ritmo cómodo solo se aplica si sigue a la vista al guardar. «Terminar» apunta el tiempo del toque.
- Datos de prueba: no proponen semana de descarga.
- Copias: los fallos al listar, restaurar o hacer una copia se avisan.
- Rendimiento: media de 7 días con una ventana que avanza; días, medias semanales, sesiones por semana, resumen de cada semana, racha, logros e hitos guardados por versión de los datos (`src/lib/cache.ts`). Progreso calcula 12 semanas, no 26. La imagen del mes se prepara un segundo después de entrar y no se repite. El reloj del entreno solo avanza con cuenta atrás o cronómetro. Las figuras animadas van a 30 fotogramas y se paran fuera de la pantalla. Sin `touchmove` en todo el documento (`touch-action: pan-x pan-y`). La comprobación de los datos y el almacenamiento persistente ya no retrasan el arranque.
- Pruebas: 274 unitarias (nuevas: `src/datos/almacen.test.ts`; pruebas de bici, fotos y descarga ampliadas) y 11 recorridos de navegador (nuevo: entreno a medias al entrar por «Empezar» y «Cerrar» sin historial).

## 0.7.0 (07/12/2026)

Mejoras 7, 8, 10, 11 y 12 de la hoja de ruta, elegidas por el usuario. Esquema 4.

- Chequeo antes de empezar (7, `src/lib/chequeo.ts`): en las sesiones de fuerza (no en pruebas ni movilidad), sueño (bien, regular o mal), energía (mucha, normal o poca) y molestias. Puntos: sueño regular 1, mal 2 y poca energía 2. Con 2 o más se activa «Hoy, más suave»; con 4, además, «Hacer movilidad en su lugar». Con molestias, cada ejercicio de la lista se toca para marcar «Me molesta» antes de empezar. Se guarda con la sesión (`Sesion.chequeo`) y va resumido en el texto para Claude.
- Sesión suave (`Sesion.suave`, `DatosPerfil.suave` en `crearPasos`): variante un paso más fácil (si no hay ya un cambio por molestia), progresión a cero y mancuerna un peso por debajo. No cuenta para la progresión ni como sesión dura para la descarga, y al terminar no propone subir.
- Semana de descarga (8, `src/lib/descarga.ts`, `Perfil.descargas` con el lunes de cada una): `estadoDescarga` la propone con 6 semanas seguidas de fuerza, con 4 y 2 sesiones duras en 14 días, o con 3 y 3 duras; una semana sin fuerza o una descarga reinician la cuenta. Tarjeta en Hoy con «Empezar esta semana» y «Ahora no» (7 días, `puchigym-descarga-aplazada`); durante la semana, «Quitar la descarga». Interruptor en Ajustes, Tu semana (`empezarDescarga`, `quitarDescarga`). `aligerar` deja el 60 % de las series, vueltas y minutos de cada minuto, con el mismo peso. Cuenta como sesión del programa, no para subir (`Sesion.descarga`). La bici no cambia.
- Prueba FTP (10, `PRUEBA_FTP`, opcional en Entrenar, Bici): 35 minutos con 10 de calentamiento, 20 al máximo constante (intensidad `maximo`) y 5 suaves. FTP = 95 % de la media de los 20 minutos (`ftpDe`), zonas de Coggan de la 1 a la 6 (`zonasFtp`, `zonaDe`, `FilasZonas`) y propuesta de ritmo cómodo al 65 % del FTP (`COMODO_FTP`), activada por defecto. Las sesiones guiadas enseñan la zona en marcha. El FTP se cambia o se quita en Entrenar, Bici (`guardarFtp`, `FTP_MIN` 30 y `FTP_MAX` 600). No cuenta para la siguiente sesión guiada.
- Árbol de habilidades sin barra (11, `src/lib/habilidades.ts`, `/entrenar/habilidades`): seis ramas (flexiones, hombros y brazos, piernas, cadera, abdomen y espalda) con 40 pasos del catálogo sin pesa, siempre sin saltos. Un paso se consigue con una serie que llega a la marca con esa variante o una más difícil, también en suave; conseguir uno da por hechos los anteriores de su rama (`estadoRamas`). Cada rama se ve plegada en tres pasos y se despliega. En el siguiente paso, «Practicarlo en tus sesiones» elige su variante (`elegirVariante`).
- Medidas (12): cadera y pecho opcionales junto a la cintura en la hoja del peso (`Pesada.cadera`, `Pesada.pecho`, de 50 a 250 cm). Grupo Medidas en Peso con la última toma y lo que ha cambiado desde la primera (`evolucionMedidas`, `formatearCm`) y línea en el texto para Claude. Los datos de prueba llevan medidas cada dos semanas.
- Fotos de progreso (12, `src/lib/fotos.ts`, `src/componentes/Fotos.tsx`): solo en el iPhone, en una base de IndexedDB aparte (`puchigym-fotos`), reducidas a JPEG de 1280 píxeles con miniatura de 240. Cuadrícula en Peso, foto a pantalla con «Borrar la foto» (con «Deshacer») y «Antes y ahora» con la primera y la última. No van en las copias del iPhone; al exportar se elige «Incluir las fotos» (decisión del usuario) y un archivo que las trae las sustituye al importarlo (`validarFotos`). «Empezar de cero» no las toca. El registro solo anota recuentos.
- Esquema 4: `descargas` y `ftp` en el perfil; `chequeo`, `suave` y `descarga` en la sesión; `cadera` y `pecho` opcionales en la pesada. `migrar()` rellena `descargas` y `ftp`.
- Pruebas: 270 unitarias (nuevas: `src/lib/descarga.test.ts`, `src/lib/bici.test.ts`, `src/lib/habilidades.test.ts` y `src/lib/fotos.test.ts`) y 10 recorridos de navegador (nuevos: chequeo, descarga, habilidades, medidas y fotos; y la prueba FTP con su resultado).

## 0.6.0 (07/12/2026)

Mejoras 2, 3, 4 y 6 de la hoja de ruta, mancuerna regulable y música de Spotify (opción A), pedidas por el usuario. Esquema 3.

- Material (`Perfil.material`: `cuerpo`, `mancuerna` o `pesa`, en lugar de `con_pesa`). Se elige con un control segmentado en el primer uso, en Entrenar y en Ajustes, Nivel y material (`OPCIONES_MATERIAL`, `useCambiarMaterial` en `src/componentes/Material.tsx`). `migrar()` pasa `con_pesa` a `material`.
- Mancuerna regulable (`Perfil.mancuerna`, `kg_mancuerna`): lo más ligero, lo más pesado y el escalón (`pesosMancuerna`, `PASOS_MANCUERNA`, por defecto de 10 a 15 kg de 2,5 en 2,5). Once ejercicios con su figura (goblet, rumano, zancada atrás, puente, remo, press en suelo, pullover, paseo, peso muerto a una pierna, press de pie y búlgara), tres programas (`mancuerna-inicio`, `mancuerna-fuerza` y `mancuerna-alto`) y prueba de nivel (`PRUEBA_MANCUERNA`, marcas en `MARCAS.mancuerna`, hasta 15 kg). Sin swing, halo, turca ni arrancada con mancuerna (el test del catálogo lo comprueba), y como mucho un ejercicio con mancuerna por bloque alterno, circuito o cada minuto (una sola mancuerna).
- Peso por ejercicio (`kgMancuerna`, `subirKgMancuerna`): la carga del programa marca el de partida; en el tope de la progresión, «Subir a X kg» al terminar la sesión, después las variantes con el peso máximo y, al final, la propuesta de pesa rusa (`sugerirPesa`). Descanso de 45 s antes de cada cambio de peso, con «Pon la mancuerna a X kilos» en pantalla y por voz (`conCambiosDePeso`, `DESCANSO_CAMBIO_PESO`). La prueba de nivel usa siempre el peso de la prueba.
- Mezcla con calistenia (`Perfil.mezclar_mancuerna`, `sesionPara`, `MEZCLAS_MANCUERNA`): con material sin pesa, un bloque con mancuerna antes de los estiramientos en cada sesión del programa.
- Música (opción A, `src/lib/musica.ts`, `src/componentes/Musica.tsx`, `Perfil.musica`): un enlace de Spotify por tipo de sesión (fuerza, bici y movilidad) en Ajustes, Música; un tipo sin lista usa la primera que haya. `normalizarEnlace` admite listas, álbumes, artistas y podcasts, también dentro de un texto y los enlaces cortos, y quita el código de seguimiento; rechaza canciones sueltas. «Poner música» al empezar abre la app de Spotify (`spotify:tipo:id`) y, si no, el enlace web. `navigator.audioSession.type = 'ambient'` para que los pitidos se mezclen con la música (`mezclarConOtraMusica`). El registro anota solo el tipo, nunca el enlace.
- Minutos a la semana (2, `Perfil.minutos_semana`, 150 por defecto, de 30 a 600 en Ajustes, Tu semana): barra en Hoy junto a la de sesiones (`BarraObjetivo`, `objetivoMinutos` en `resumenSemana`).
- Hitos del peso (3, `src/lib/hitos.ts`): cada 2 kg y cada 5 % desde la media de la primera semana, hasta el objetivo (o el 70 % del peso de partida). Se miden con la media de 7 días; un hito de kilos pegado a uno de porcentaje se quita. Grupo Hitos en Peso con los conseguidos y el siguiente con su fecha prevista; aviso en Hoy durante 7 días y al apuntar el peso (`novedadPeso`).
- Movilidad en el descanso (4): sesión `movilidad` de 10 minutos (doce posturas, dos vueltas) con botón en Hoy los días de descanso. No cuenta como sesión de fuerza del plan (`cuentaEnPlan`, `PLANTILLA_MOVILIDAD`) pero suma minutos.
- Logros (6, `src/lib/logros.ts`): se calculan con lo guardado, sin guardar nada aparte. Primera sesión, 10 a 200 sesiones, primera semana cumplida, minutos de la semana, rachas de 4, 12 y 26 semanas, primer programa terminado, marcas de intermedio y de avanzado, media hora y 10 sesiones de bici, primeros hitos del peso y peso objetivo. Resumen en Progreso y pantalla `/progreso/logros`; los nuevos se enseñan al terminar una sesión de fuerza o de bici (`TarjetaLogrosNuevos`, `nuevosCon`) y al apuntar el peso.
- `formatearPesa` para los kilos con decimales (12,5).
- Pruebas: 247 unitarias (nuevas: `src/lib/mancuerna.test.ts`, `src/lib/musica.test.ts` y `src/lib/logros.test.ts`) y 8 recorridos de navegador (nuevo: mancuerna, música, movilidad en el descanso y logros; el entreno guiado comprueba el primer logro).

## 0.5.1 (07/12/2026)

Revisión del código y de la estabilidad pedida por el usuario: tres revisiones independientes y sus hallazgos, todos corregidos con su prueba. Sin cambio de esquema.

- Entreno a medias (`src/lib/enCurso.ts`): borrador en `localStorage` (`puchigym-entreno-en-curso`, 12 horas) a cada paso del entreno guiado y en cada cambio de la bici. Si iOS cierra la app, Hoy enseña «Tienes un entreno a medias» con «Seguir» (vuelve en pausa al mismo paso, `?seguir=1`), «Guardar» (lo hecho, como sesión a medias) y «Descartar».
- Sin dobles guardados: id de sesión estable y guarda contra el doble toque en el entreno, la bici guiada y la bici apuntada; `terminarSesion` es idempotente.
- Entreno: saltar o volver con la pausa puesta ya no suma el tiempo de pausa y el paso nuevo empieza en pausa; «Terminar antes» marca la sesión como a medias (`incompleta`) solo si faltan series; el audio y la pantalla encendida se recuperan al reanudar (`reanudarAudio`, `pedirCandado` sin peticiones dobles).
- Progresión: solo cuentan las series hechas con la variante actual (`conVarianteActual`); cambiar de variante empieza de cero desde ese momento (`elegirVariante`, que rechaza ejercicios desconocidos).
- Prueba de nivel con pesa: la sentadilla goblet usa la pesa pesada, como piden las marcas. Una prueba sin series no cuenta (`pruebaValida`), ni una prueba de bici a medias.
- Plan: el domingo anterior cuenta para no poner dos días de pesa seguidos, y un día de pesa preferido no se usa si queda pegado a otro que no se eligió (`pegadoSinElegir`).
- Peso: la proyección cuenta desde hoy y no desde la última pesada; si la tendencia ya pasó el objetivo, «llegado»; «lento» en lugar de «parado» cuando se va en la buena dirección pero se tardaría más de 3 años.
- Pesa más pesada: `sugerirPesa` propone la siguiente pesa del catálogo (`PESAS_POSIBLES`, movido a `src/lib/pesas.ts`).
- Datos de prueba: ya no borran las pesadas reales del mismo día.
- Copias: la de antes de importar solo se salta si los datos son idénticos a los de la última (`copiaRepetida`) y espera a que termine el guardado; la copia diaria también al volver a la app; el aviso de exportar usa el día local.
- Actualización: sin aviso durante un entreno o una bici; «Actualizar» espera al guardado antes de recargar.
- «Deshacer» podía volver a un estado anterior si había otro cambio a la vez (`intentarDeshacible` toma el estado dentro de la operación).
- Pantalla de error (`ErrorPantalla`): un fallo de una pantalla se anota en el registro y ofrece volver al inicio, en lugar de dejar la pantalla en blanco.
- Gráficos: los táctiles ya no disparan la vuelta atrás al deslizar (`data-deslizable`). La imagen del resumen del mes se prepara antes del toque, para que la hoja de compartir se abra.
- Pruebas: 178 unitarias (nuevas: borrador del entreno, «Deshacer» con IndexedDB simulado, copias, plan, nivel, peso, progresión y datos de prueba) y 7 recorridos de navegador (nuevo: entreno a medias).

## 0.5.0 (07/12/2026)

Pedida por el usuario. Sin cambio de esquema.

- Fuera la sentadilla en la pared: `Ejercicio.retirado` y `CATALOGO` (el catálogo visible). Se quita de la prueba de nivel sin pesa y de las sesiones de calistenia (en el circuito, plancha; en el día A de las semanas 3 y 4, sentadilla). Se conserva en el código para leer el historial; `arregloMolestia` no propone ejercicios retirados.
- Subir de nivel: `src/lib/nivel.ts` con las marcas de la prueba de nivel por material (`MARCAS`), `evaluarMarcas`, `ultimaPrueba` y `textoHecho`. Operación `subirNivel`. Componentes `FilasMarcas` y `useSubirNivel` (`src/componentes/Nivel.tsx`).
- Dónde se ve: al terminar una prueba de nivel (con «Subir» después de guardarla), aviso en Hoy con «Deshacer» y «Ahora no» (`descartarSubida`, en `localStorage`) y grupo «Para subir a…» en Entrenar. El texto para Claude incluye las marcas y lo conseguido.
- Programa nuevo «Calistenia: nivel alto» (`calistenia-alto`), para el nivel avanzado sin pesa. Antes, avanzado sin pesa repetía el programa intermedio.
- Arreglo: «Sentadilla libre» en lugar de «Sentadilla: sentadilla libre» también en los textos de lo conseguido.
- Pruebas: 170 unitarias y 6 recorridos de navegador (nuevo: subir de nivel con «Deshacer» y «Ahora no»).

## 0.4.0 (07/12/2026)

Mejoras 1, 4 a 11, 13 y 14 elegidas por el usuario y modo sin pesa. Esquema 2.

- Sin pesa: `Perfil.con_pesa`, `Programa.material` y `materialDe`. Dos programas de calistenia (`calistenia-inicio` y `calistenia-fuerza`), prueba de nivel sin pesa (`PRUEBA_CUERPO`, `PRUEBAS`), sesión exprés sin pesa y `sueltasDe`. Elección en el primer uso («Aún no tengo pesa»), en Entrenar (`ElegirMaterial`) y en Ajustes, Nivel y material (`cambiarMaterial`). `empezarPrograma` cambia el material del programa; con pesa exige alguna. Textos con `nombreFuerza` e iconos con `iconoFuerza`.
- Seis ejercicios sin pesa con su figura: `bisagra-una-pierna`, `sentadilla-pared`, `ytw`, `sentadilla-bulgara`, `pica` y `barca` (38 en total).
- Variantes con pesa (11): los ejercicios de pesa pasan de fácil y difícil a una escalera con pausas y bajadas lentas (`VARIANTE_NORMAL`). Aviso de pesa más pesada (`sugerirPesa`).
- Progresión por ejercicio (8) en `src/lib/progresion.ts`: `veredicto`, `calcularProgresion` y `varianteSiguiente`; se aplica en `crearPasos` y se guarda con `terminarSesion`. Al terminar, «Para la próxima sesión» y propuesta de variante.
- Descanso ajustable (4): −15 s y +15 s, guardado por ejercicio (`sumarDescansos`, `PasoDescanso.tras`).
- «Me molesta» (9): `marcarMolestia` y `quitarMolestia`, 14 días; `arregloMolestia` baja la variante o cambia el ejercicio por zona (`RECAMBIO`).
- Sesión corta (7): `recortar` y `MINUTOS_PARA_CORTA`; «Tengo 15 minutos» en Hoy y Entrenar, y Completa o Corta al empezar (`?corta=1`). `Sesion.corta`.
- Evolución por ejercicio (5): `evolucionEjercicio`, `comparativaPruebas` y `GraficoLinea`.
- Resumen del mes (13): `resumenMes` y la imagen para compartir (`src/lib/imagenMes.ts`).
- Analizar con Claude (6): `textoAnalisis`, con el peso opcional.
- Bici (10): prueba de ritmo cada 4 semanas (`PRUEBA_BICI`, `tocaPruebaBici`, `vatiosMediosPrueba`) y gráfico de vatios.
- Peso (14): `estadoObjetivo` y «Para llegar a tu objetivo» con dos opciones de bici.
- Copia (1): aviso de exportar en Hoy a los 14 días (`tocaAvisoExportar`, «Más tarde» lo aplaza 3).
- Arreglos: las escalas de los gráficos cubren siempre el máximo (antes un dato podía quedar por encima); `FilaInterruptor` con el margen de las filas; el valor largo de una `Fila` se recorta en lugar de montarse sobre el texto; «Sentadilla libre» en lugar de «Sentadilla: sentadilla libre».
- Pruebas: 150 unitarias y 5 recorridos de navegador (nuevo: sin pesa, sesión corta, «Me molesta», resumen del mes, Analizar con Claude y paso a la pesa).

## 0.3.0 (07/12/2026)

- Desplazamiento: cada pantalla nueva empieza arriba y al volver atrás se recupera la posición (`Estructura`, `history.scrollRestoration` manual). Antes, el detalle de un ejercicio se abría a la altura en la que estaba la lista.
- Ajustes por apartados, como en PuchiFin (`/ajustes/:apartado`): Nivel y pesas, Tu semana, Pitidos y voz, Apariencia, Copias de seguridad, Registro e incidencias y Datos de prueba. Engranaje también en Hoy; Ajustes ya no marca la pestaña Progreso.
- Registro e incidencias: texto del usuario más el registro técnico para copiar o compartir (`textoRegistro` con incidencia, `compartirTexto`), lista de las últimas entradas con filtro de errores y borrado con confirmación y «Deshacer» (`restaurarRegistro`).
- Copias: se conservan las de los 3 últimos días, con un tope de 10 y siempre la más reciente (`copiasSobrantes`, `DIAS_COPIAS`). La limpieza se hace también al abrir la app.
- Pruebas: 94 unitarias y 4 recorridos de navegador (desplazamiento al abrir un ejercicio y al volver, registro, borrado con «Deshacer» y copia manual).

## 0.2.0 (07/12/2026)

- Sin días libres en lo que queda de semana, la bici que falta va detrás del primer día de pesa que no esté fijado a mano (decisión del usuario). Las pesas no se juntan. `PlanSemana.juntadas` y aviso en Hoy.
- «Ya no cabe» en singular cuando solo queda una sesión.

## 0.1.0 (07/12/2026)

Primera versión.

- Primer uso en cinco pasos: nivel, pesas, flexiones que salen, semana con días preferidos, peso, objetivo y vatios a ritmo cómodo.
- Hoy: lo que toca, «Hoy no puedo» y «Hacer otra cosa», la semana con sus siete días (tocar un día lo fija), estadísticas, racha, la semana pasada en una frase y el peso.
- Plan de la semana calculado (`src/lib/plan.ts`): reparte las sesiones en los días preferidos, recoloca lo que no se hizo y evita días de pesa seguidos.
- Días de pesa y bici (tipo `doble`): un día marcado en los dos tipos o fijado como «Pesa y bici» lleva las dos sesiones; hecha una, hoy queda la otra (`DiaPlan.falta`). Caben 7 sesiones más una por cada día de pesa y bici (`sesionesQueCaben`).
- Catálogo de 32 ejercicios sin saltos (`src/lib/ejercicios.ts`) con figura animada dibujada por la app (`src/figuras`). La interpolación mantiene en el suelo lo que apoya a mitad de movimiento.
- Tres programas por nivel, prueba de nivel y sesiones sueltas (`src/lib/programas.ts`); pasos del entreno (`src/lib/pasos.ts`).
- Entreno guiado a pantalla completa con cuenta atrás, pitidos, voz, pantalla encendida, técnica a un toque, cambio de variante, pausa y resumen final.
- Bici guiada por fases y vatios, y bici apuntada a mano. Propuesta de subir o bajar el ritmo cómodo.
- Calorías por vatios (bici) y por MET (pesa y sin pesa) (`src/lib/calorias.ts`).
- Peso: media de 7 días, tendencia, proyección al objetivo con horquilla, aporte del ejercicio, simulador y avisos (`src/lib/peso.ts`). Gráfico SVG propio con toque para ver el dato.
- Progreso: racha, barras por semana, semanas, pruebas, mejores marcas e historial.
- Ajustes: nivel, pesas, semana, pitidos y voz, tema, exportar e importar, copias, datos de prueba, empezar de cero, registro y versión.
- Herramientas de PuchiFin: almacén en IndexedDB, copias, registro, aviso de nueva versión con novedades, hojas, interruptores y vuelta atrás deslizando. Nombres con el prefijo `puchigym` para no chocar con PuchiFin en el mismo origen.
- Pruebas: 88 unitarias y 3 recorridos de navegador en un iPhone 17 simulado (402 por 874, @3x).
