# Cambios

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
