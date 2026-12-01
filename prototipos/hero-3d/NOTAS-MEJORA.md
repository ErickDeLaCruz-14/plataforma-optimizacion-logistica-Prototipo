# Notas de mejora del hero 3D

## Cómo se mide

- Abre la página con `?debug` (por ejemplo `http://localhost:5173/?debug`). Arriba a la derecha aparece un panel con fps, peor cuadro, draw calls, triángulos, geometrías, texturas y shaders. Sin `?debug`, el código del panel no se carga.
- Las mediciones se hacen con Playwright en dos tamaños: 1440×900 y 390×844. En cada paso se centra la sección y se esperan 2 s; después se hace un scroll completo con la rueda.
- Equipo: portátil con gráficos integrados AMD Radeon 660M y pantalla de 60 Hz, así que 60 fps es el techo.
- Cuidado al medir: si otra ventana tapa la del navegador, Chrome limita la página a 1 fps. Hay que traer la ventana al frente antes de cada medición.

## Línea base (antes de la fase 1), three 0.180

| | 1440×900 | 390×844 |
|---|---|---|
| fps en reposo, en cada paso | 60 (peor cuadro 17–19 ms) | 60 (peor cuadro 18–20 ms) |
| fps durante el scroll | mínimo 43, casi siempre 60 | 54–60 |
| draw calls | 198 (hero) a 256 (consolidar) | 170 a 256 |
| triángulos | 30k a 52k | 22k a 52k |
| resolución | 1.50x | 1.50x |
| peso de `prototipo.html` | 538 kB (140 kB en gzip) | |
| consola | solo un 404 del favicon | |

Lectura: el rendimiento sobra en este equipo, pero hay 200–250 draw calls para una escena pequeña, porque cada pieza del camión es una malla aparte. Ahí hay margen para pagar los efectos nuevos (Fase 5).

## Plan

### Fase 1: narrativa de scroll
- Agregar `gsap` (con ScrollTrigger y SplitText) y `lenis`. Lenis se sincroniza con ScrollTrigger: `lenis.on('scroll', ScrollTrigger.update)` y `gsap.ticker` llama a `lenis.raf`. El render de three también pasa al `gsap.ticker`, para tener un solo bucle.
- El progreso de 0 a 4 sale de un ScrollTrigger por sección, con scrub, en vez de medir el DOM en cada cuadro.
- Cada sección tiene entrada, pausa y salida: el panel entra al llegar, se queda quieto en la meseta central y sale. La cámara llega a su toma antes de la pausa.
- Títulos con SplitText por línea: suben 12 px con un desvanecido corto, sin rebote.
- Indicador de 5 pasos a la derecha: botones `aria-current` que llevan a cada paso con `lenis.scrollTo`, y que se pueden usar con teclado.
- Snap suave al paso más cercano solo cuando el scroll se detiene, sin bloquear la rueda.
- Con `prefers-reduced-motion`: sin Lenis, sin snap ni SplitText, y la cámara salta directo a la toma.
- Verificación: capturas de los 5 pasos, la consola y los fps en scroll.

### Fase 2: mostrar el producto
- Mapa nuevo: los tres almacenes quedan al sur de la avenida, a lo largo de la calle transversal, en el orden Haina → Herrera → Los Alcarrizos. El camión entra por la transversal, se detiene en cada almacén, gira a la avenida y se estaciona. El recorrido se define con una sola curva (`CatmullRomCurve3`) que comparten el camión y la línea luminosa.
- Paso 1: el scroll mueve al camión por la ruta, y la ruta se va trazando detrás de él como una cinta con brillo hecha con un shader propio (al estilo de Madar). En cada parada, las cajas de esa empresa saltan en arco a la caja abierta.
- Antes contra después: en el paso 2, tres camiones translúcidos con un tercio de carga cada uno se funden en el camión real. El panel lo cuenta: "3 viajes con 33 % → 1 viaje con 72 %".
- Ocupación: un medidor 3D dentro de la caja, un plano de nivel teal que sube hasta el 72 %, sincronizado con las barras del panel. Los contadores suben con el scroll.
- Reparto: al entrar en el paso 3, cada empresa se ilumina a su turno (sus cajas en 3D y su fila en el panel) mientras su monto cuenta hacia arriba. El ahorro de RD$ 1,216 cierra con un pulso amarillo.
- Cifra nueva: km recorridos, sacados de la longitud de la curva y escalados, marcada como "dato simulado".

### Fase 3: fidelidad visual
- `postprocessing` (pmndrs) con N8AO para la oclusión ambiental, SMAA y un bloom selectivo con umbral alto (solo lo emisivo: faros, calaveras y lámparas).
- Escalones de calidad: primero se apaga el bloom, después el AO, después las sombras y por último baja la resolución.
- Asfalto, concreto y zinc con grano y parches generados en canvas, sin imágenes. Sombras de contacto falsas debajo del camión y de los carros.
- Luz de mañana tropical, con el sol más cálido y algo de calima. Palmas, un colmado, guaguas y motores, todo en el mismo estilo low-poly limpio.
- Camión: vidrios con reflejo del entorno, limpiaparabrisas, y una suspensión que cabecea al arrancar y frenar (según la aceleración en la curva).

### Fase 4: interacción
- Al pasar el mouse o tocar una fila de empresa, se resaltan sus cajas y su almacén. Con raycaster, al pasar sobre una caja o un almacén se resalta su fila.
- Hero: órbita limitada al arrastrar, con retorno elástico, y parallax de mouse.
- Foco visible en todo lo interactivo.

### Fase 5: rendimiento
- Unir las mallas estáticas del camión por material con `BufferGeometryUtils.mergeGeometries`, y lo mismo con las piezas fijas del entorno. Objetivo: menos de 80 draw calls.
- Pausar el render con `visibilitychange` y cuando no hay movimiento.
- Medir de nuevo y anotar el antes y el después.

### Fase 6: móvil, accesibilidad y respaldo
- Revisar `TOMAS_MOVIL` para la ruta nueva: texto abajo, escena arriba.
- Contraste AA, `aria` en el indicador y `prefers-reduced-motion` en todo.
- Sin WebGL: imagen fija del momento clave, generada desde la escena y guardada como webp dentro del HTML.

### Fase 7: la landing alrededor del hero
- Después de la salida: contadores (datos simulados), proceso en 3 pasos, beneficios en dos columnas (empresas y transportistas), preguntas frecuentes y cierre con CTA.
- Mapa de puntos del Gran Santo Domingo en SVG, con pines que laten en Haina, Herrera y Los Alcarrizos, e insignia circular giratoria. Botón "Rastrear envío" en la barra.
- Espacio vacío marcado "Espacio para testimonios reales".

## Registro de mediciones

| Fase | Escritorio 1440×900 (fps · peor cuadro · draw calls · triángulos) | Notas |
|---|---|---|
| Base | 60 · 17–19 ms · 198–256 · 30–52k | |
| 1 | 60 · 17–19 ms · 179–259 · 29–53k | Lenis + ScrollTrigger en el mismo ticker: sin costo medible. |
| 2 | 60 · 18–19 ms · 150–244 · 21–52k; en el "antes contra después" 635 · 99k | Las tres copias del camión triplican los draw calls durante ese momento. Se resuelve en la Fase 5 uniendo geometrías. |

| 3 | 60 · 17–22 ms · 212–261 · 35–58k (bloom y SMAA a 1.5x) | Postproceso con `postprocessing` (unos 30 kB en gzip). |
| 4 | igual que la 3 | Raycast una vez por cuadro y solo con mouse; la órbita no agrega draw calls. |
| 5 | 60 · 18–21 ms · 106–219; en el "antes contra después" 335 (antes 635) | Piezas fijas del camión y de cada rueda unidas por material con `mergeGeometries`. |
| 7 (final) | 60 · 18–19 ms · 109–335; scroll completo: mínimo 61, promedio 62 | Con la landing a la vista el 3D no se dibuja. |
| 7 (final), 390×844 | 60 · 17–18 ms · 106–278; scroll completo: mínimo 61 | |

Móvil (390×844, CPU frenada 4x para simular gama media): hero a 62 fps. En la ruta y en el "antes contra después" bajó a 41–48 fps; la calidad apagó bloom y sombras y bajó a 1.0x, y volvió a 62 fps. Nunca bajó de 30.

Peso: `postprocessing` pesa más de lo que estimé al principio (unos 75 kB en gzip, con los shaders de SMAA y bloom). `prototipo.html` queda en unos 935 kB (292 kB en gzip), por debajo de los 2 MB, y sigue funcionando sin internet (las fuentes de Google son opcionales: sin red se usan las del sistema).

### Decisiones de la Fase 6
- Sin WebGL (o con `?sin3d` para probarlo), el fondo es una imagen fija del momento clave: la ruta trazada y el camión lleno. La generé desde la escena, pesa 64 kB en JPEG y va dentro del HTML. En móvil se ve arriba, con el texto debajo.
- Contraste revisado con la fórmula de WCAG: texto secundario sobre blanco 7.4:1, sobre el fondo gris 6.6:1, pie 9.4:1, barra 10.6:1 y ahorro 14.2:1. Todo pasa AA.
- Indicador de pasos: `nav` con `aria-label`, cada botón con `aria-label` "Paso N: nombre" y `aria-current="step"` en el activo. En móvil, cada toque ocupa 40×40 px.
- Paneles de móvil translúcidos con desenfoque (idea de Translo), para que la escena se intuya detrás.
- El resalte de cada empresa brilla en su propio color: con blanco, las cajas teal oscuras se veían grises.

### Decisiones de la Fase 5
- Los draw calls que quedan son sobre todo el pase de sombras (cada objeto que proyecta sombra se dibuja dos veces) y los vehículos del tráfico. Bajar de 80 obligaría a quitar sombras o a unir el tráfico en `BatchedMesh`, y en este equipo ya no hace falta.
- El render se pausa solo cuando la pestaña no está visible: el ticker de GSAP usa `requestAnimationFrame` y el navegador lo detiene.
- No probé `WebGPURenderer`: el postproceso de pmndrs es solo WebGL, y con WebGPU habría que rehacerlo en TSL.

### Decisiones de la Fase 3
- **Sin oclusión ambiental.** Probé N8AO (media resolución, modo Performance): con la niebla de distancia y las piezas transparentes de la escena (techo y pared de la caja, etiquetas de la ruta), la imagen quedaba lavada. Combinado con el bloom, llegaba a quedar blanca. Cambiar la corrección de gamma no lo arreglaba. GTAO es de la otra cadena de postproceso (la de three), así que tampoco encaja sin rehacer el pipeline. El contacto con el piso lo dan las sombras reales y las manchas bajo el camión y los carros.
- Bloom con umbral 1.0 en HDR: solo brillan los faros, las calaveras, las lámparas y la línea de la ruta.
- Calidad adaptable: primero se apaga el bloom, después las sombras y por último baja la resolución. Solo baja tras dos segundos lentos seguidos, porque al arrancar la compilación de shaders daba tirones que antes apagaban los efectos sin necesidad.
- En producción, `renderer.debug.checkShaderErrors` está apagado. No lee los registros del compilador (los avisos X3595 del driver salían de ahí) y compila más rápido.
- Asfalto y aceras con textura generada en canvas (grano, parches y juntas), sin imágenes.
- Contexto dominicano: palmas instanciadas (dos draw calls para todas), un colmado al inicio de la ruta, una guagua y dos motores en el tráfico. Las palmas que tapaban el camión en el hero y en el paso 2 se quitaron.
- Camión: limpiaparabrisas y una suspensión que cabecea al arrancar y frenar (resorte amortiguado sobre la aceleración en la ruta). Con `prefers-reduced-motion` no cabecea.

### Decisiones de la Fase 2
- Los almacenes se movieron al sur de la avenida, en fila sobre la transversal, para que la ruta óptima sea un solo recorrido sin vueltas: Haina → Herrera → Los Alcarrizos, giro a la avenida y estacionamiento.
- El "antes contra después" empezó con camiones translúcidos, pero contra los edificios claros no se leían. Quedaron tres copias sólidas del camión, cada una con la carga de una sola empresa, en los mismos lugares que ocupará en el camión real. Al juntarse coinciden con él y se ocultan sin que se note.
- Los porcentajes de "viaje solo" salen de los datos: 1,200, 1,400 y 1,000 kg sobre 5,000 kg dan 24 %, 28 % y 20 %.
- No agregué la cifra de km recorridos: con un mapa esquemático habría que inventar la escala.

### Decisiones de la Fase 7
- La landing sigue al hero en HTML y CSS, sin 3D. Cuando tapa la pantalla, el render se pausa y el indicador de pasos se oculta.
- Cada sección tiene una entrada distinta, sin "fade-up" repetido:
  - la línea del proceso se dibuja con el scroll y los números se encienden;
  - los contadores suben una vez;
  - los pines del mapa aparecen en orden y la ruta se traza;
  - los beneficios se revelan con un recorte;
  - las preguntas y el cierre no tienen animación.
- El mapa es un esquema de puntos del Gran Santo Domingo con la costa aproximada y la leyenda "Esquema, no a escala": no pretende ser geografía exacta.
- Las cifras de la landing salen de los datos de la ruta de ejemplo (3 → 1 viajes, 72 %, 14 m³, RD$ 1,216) y están marcadas como simuladas. No hay testimonios ni logos inventados: queda un bloque "Espacio para testimonios reales".
- Las preguntas frecuentes solo afirman lo que ya cuenta el prototipo (reparto por toneladas-kilómetro, seguimiento con foto de entrega, liquidación al transportista). Quité una pregunta sobre cargas que no caben en ninguna ruta porque habría inventado ese comportamiento.
- "Rastrear envío" lleva a un formulario de prototipo: valida el código y avisa que el rastreo real está en la plataforma.

## Lo que recomiendo para la siguiente sesión

1. Probar en un teléfono de gama media real y ajustar `TOMAS_MOVIL` con lo que se vea.
2. Pasar el texto por revisión del equipo (sobre todo las preguntas frecuentes) y alinear la paleta cuando se apruebe la v2.
3. Si se quiere oclusión ambiental, probar el pipeline de postproceso de three (GTAO) en lugar de pmndrs, midiendo el costo en este equipo.
