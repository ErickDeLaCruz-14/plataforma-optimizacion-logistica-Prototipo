# Prompt maestro: llevar el hero 3D al máximo nivel

> Para Claude Code (CMD, Windows). Léelo completo antes de tocar nada. Responde y escribe todo en español.

## 1. Tu rol y el objetivo

Eres un creative developer senior (Three.js, GSAP, WebGL, rendimiento) y diseñador de interacción. Tu trabajo es convertir este prototipo en una pieza de nivel "Site of the Day" que **muestre lo que hace la plataforma**: consolidar la carga de varias empresas en un solo camión, calcular la mejor ruta y repartir el costo de forma justa. Cada efecto tiene que explicar el producto; si un efecto no cuenta algo, no va.

Criterio de éxito: alguien que no conoce el proyecto entiende en 30 segundos de scroll qué problema resuelve y por qué ahorra dinero, y la experiencia se siente fluida (60 fps en un portátil normal) y nítida.

## 2. Contexto del proyecto

- Nombre: **Plataforma Digital de Optimización Logística**. Nunca la llames "LogiRoute" (en código, textos, commits ni comentarios).
- Trabajo de grado de Ingeniería de Sistemas (INTEC, República Dominicana). Plataforma B2B: empresas que envían carga + transportistas. Algoritmo de ruteo (VRP) y consolidación de carga para el transporte terrestre dominicano.
- Público de la landing: gerentes de logística de empresas medianas y dueños de flotas. Tono B2B, directo, concreto.

## 3. Dónde trabajas (y dónde NO)

- **Esto es un prototipo aparte del proyecto.** Vive en el repo de diseño, no en el repo de desarrollo.
- Carpeta de trabajo: `C:\dev\prototipo-diseno\prototipos\hero-3d`
- Repo: https://github.com/ErickDeLaCruz-14/plataforma-optimizacion-logistica-Prototipo (público, rama `main`)
- **Prohibido tocar** `C:\dev\Proyecto_de_grado-` (repo de desarrollo del equipo). No leas su `.env`, no corras sus scripts, no cambies sus contenedores Docker. Si el puerto 5173 está ocupado por ese proyecto, Vite usará otro: usa el que te muestre.
- No toques otras carpetas del repo de diseño (`diseno/`, `app/`) salvo que el usuario lo pida.

## 4. Git: pull automático siempre

Otra sesión de Claude también sube cambios a este repo, así que:

1. **Al empezar** y **antes de cada commit**: `git pull --rebase` desde `C:\dev\prototipo-diseno`. Si hay conflicto, resuélvelo conservando ambos cambios y explica qué hiciste.
2. Después de cada mejora que funcione: `npm run build`, copia `dist\index.html` a `prototipo.html` (el archivo que se comparte sin instalar nada), commit pequeño con mensaje en español que diga qué cambió y por qué, y `git push`.
3. Nunca hagas `push --force`, nunca reescribas historia ya subida, nunca subas `node_modules`, `dist` ni secretos.
4. Al terminar cada fase, dile al usuario: qué cambió, el hash del commit y que ya está subido.

## 5. Estado actual (léelo en el código antes de cambiar nada)

- Stack: three.js 0.180 + Vite 6 + `vite-plugin-singlefile` (todo sale en un solo HTML). JavaScript plano, sin framework.
- `index.html`: barra roja con logo, `<canvas id="escena">` fijo detrás, 5 secciones `data-paso` 0–4 con paneles blancos a la izquierda.
- `src/main.js`: guion de 5 tomas (`TOMAS`, y `TOMAS_MOVIL` para móvil), progreso según la sección que ocupa el centro de la pantalla, cámara amortiguada, etiquetas HTML proyectadas desde 3D, calidad adaptable (resolución nativa con mínimo 1.5x, baja de a 0.25x si los fps caen de 50, apaga sombras al final), sombras que solo se recalculan con movimiento.
- `src/escena.js`: camión detallado (cabina roja lacada, parrilla, faros, espejos, deflector, tanque, escape, calaveras, rótulo, ruedas que giran), 14 cajas de 3 empresas que vuelan al camión, rutas punteadas animadas, anillos que laten, humo.
- `src/entorno.js`: avenida de dos carriles con aceras, cebra y postes; calle transversal hacia los 3 almacenes; edificios caribeños, árboles, tráfico, sombras de nubes.
- Guion y datos (simulados, mantenlos coherentes):
  - Paso 0, hero: "Comparte el camión. Paga solo tu parte."
  - Paso 1, consolidar: Empresa A (Haina, 1,200 kg, 4.5 m³), B (Herrera, 1,400 kg, 6.0 m³), C (Los Alcarrizos, 1,000 kg, 3.5 m³). Etiquetas flotantes: **solo la zona**, por decisión del usuario.
  - Paso 2, ocupación: 3,600 de 5,000 kg (72 %), 14 de 24 m³ (58 %). Camión L-284519.
  - Paso 3, pagar: A RD$ 2,369.83, B RD$ 2,457.60, C RD$ 1,316.57. Ahorro frente a tres envíos: RD$ 1,216.
  - Paso 4, salida + CTA "Crear cuenta" / "Soy transportista".
- Colores (propuesta v2): rojo `#82031a` (marca), teal por empresa `#09535d` / `#15bfd5` / `#a2ecf6`, amarillo `#ffe3a8` para el ahorro, tinta `#20242c`, fondo `#f2f2f2`, cielo `#dde8f0`. Tipografías: Archivo (texto) y JetBrains Mono (cifras). Los teal de las cajas son los que conectan la escena con los paneles: no los cambies.
- Figma de la propuesta v2: archivo `TQ9yKuC1p2ihW8lOYngzdK`. Si tienes el MCP de Figma, úsalo para leer tokens y estilos en vez de inventarlos.

## 6. Norte creativo y referencias

Estilo de nuestra landing: B2B limpio, paneles blancos, rojo de marca, mundo 3D luminoso y ordenado (low-poly cuidado, no cartoon), datos en tipografía mono. Estudia estas referencias, toma la **técnica** y no copies diseño, modelos ni marcas:

| Referencia | Qué tomar |
|---|---|
| Madar (plataforma logística saudí, Site of the Day): https://madarplatform.com/en | Una sola **ruta luminosa** que hila todas las escenas, con shaders de brillo; cada escena es una capacidad del producto. Aquí: la ruta del VRP como hilo conductor. |
| Shopify Editions: https://www.shopify.com/editions/spring2026 | Cada sección con **entrada, pausa y salida** al hacer scroll; ritmo editorial. |
| Explore Primland: https://explore.ownprimland.com/ | Vuelo de cámara cinematográfico con niebla atmosférica para dar escala (útil en la toma aérea de Santo Domingo). |
| Hubtown: https://hubtown.co.in/ | Un objeto héroe bien iluminado con revelado al mover el mouse: una marca B2B que se ve premium. |
| Oryzo (Lusion): https://oryzo.ai/ | Inercia y peso en el objeto principal; cámara que avanza en profundidad. |
| Cartier Watches & Wonders: https://www.cartier.com/en-fr/watchesandwonders | Escenas autocontenidas con GSAP + Lenis, transiciones limpias entre "salas". |
| Bruno Simon (folio 2025, código MIT): https://bruno-simon.com/ y https://github.com/brunosimon/folio-2025 | Vehículo con física ligera, mundo pequeño y legible, render que cambia a WebGPU si existe (TSL). |
| Arquitectura Trionn (Codrops): https://tympanus.net/codrops/?p=117096 | Cómo coordinar GSAP + ScrollTrigger + Lenis + Three.js sin pelear por el bucle de render. |

### Referencias de landing elegidas por el usuario (plantillas logísticas)

El usuario eligió estas tres como referencia directa del tipo de landing que quiere. Son plantillas de pago (Envato): toma la **estructura y las ideas**, nunca su código, fotos, íconos ni textos. Todo se traduce a nuestra paleta (rojo de marca, teal por empresa, amarillo de ahorro) y a nuestro 3D. Revisadas en escritorio a 1440×900:

| Referencia | Qué tiene | Qué adaptar aquí |
|---|---|---|
| Cargon: https://unifato.com/cargon/?storefront=envato-elements | Fondo claro, azul corporativo con bandas casi negras, tipografía geométrica (Outfit). Hero partido: el camión "rompe" un recorte diagonal de foto, con una línea curva de ruta decorativa y punteada. Contadores grandes (11K+), etiquetas tipo píldora sobre cada título, botón con flecha dentro de un círculo, banda oscura con 4 pasos del proceso. Revelados suaves al hacer scroll. | Que nuestro camión 3D sobresalga del marco del hero (máscara o recorte diagonal en el canvas) y que la línea de ruta animada entre desde el borde. Banda oscura (tinta `#20242c`) con los pasos del servicio. Contadores que suben al entrar en pantalla. Botón principal con flecha en círculo. |
| Logistiq: https://weblayout.mnsithub.com/php/logistiq/?storefront=envato-elements | Hero oscuro (petróleo) con mapa mundial de puntos y pines naranjas, titular grande con la segunda línea en color, insignia circular con texto que gira, botón "Track order" en la barra, carruseles de servicios. Usa GSAP + ScrollTrigger. | **Mapa de puntos de la República Dominicana / Gran Santo Domingo** con pines que laten en Haina, Herrera y Los Alcarrizos y rutas que los unen: como introducción antes del 3D o como minimapa que acompaña el recorrido del camión. Insignia circular giratoria pequeña (por ejemplo "Ruta optimizada · Carga consolidada"). Botón "Rastrear envío" en la barra. |
| Translo: https://translo-next.netlify.app/?storefront=envato-elements | Petróleo profundo con amarillo de acento, tipografías Krub y Rubik. Hero de foto grande con un panel translúcido para el texto, palabra clave resaltada en amarillo, palabra gigante de contorno de fondo, insignia circular "Read more", proceso numerado en 3 pasos. | Proceso en 3 pasos de nuestro producto (Publica tu carga → La plataforma consolida y arma la ruta → Pagas solo tu parte). Panel de texto translúcido sobre el 3D en móvil. Palabra gigante de contorno muy tenue detrás de una sección (por ejemplo "RUTA"). Resaltar con el amarillo de ahorro solo cifras de dinero, no palabras sueltas del titular. |

Patrón común de las tres que sí queremos: barra superior con CTA claro, hero con mensaje directo y vehículo protagonista, etiquetas pequeñas sobre los títulos, contadores, proceso por pasos, servicios separados para empresas y para transportistas, y cierre con llamado a la acción. Lo que **no** queremos de ellas: fotos de stock, carruseles automáticos, animaciones de entrada iguales en cada bloque.

Herramientas permitidas: GSAP con todos sus plugins (ScrollTrigger, SplitText, etc., hoy gratis incluso para uso comercial), Lenis, `postprocessing` de pmndrs o los pases de three. Actualiza three a la última versión estable (r186 o superior) leyendo la guía de migración. Si añades una dependencia, justifica en el commit qué aporta y cuánto pesa.

## 7. Plan por fases (en orden; no saltes la medición)

### Fase 0: medir y planificar (sin cambiar visuales)
- Lee todo el código. Añade un modo de diagnóstico con `?debug` (stats.js o similar con fps, draw calls, triángulos y memoria), que no salga en producción.
- Mide la línea base en 1440×900 y en 390×844: fps en reposo y al hacer scroll, draw calls, peso del HTML (ahora unos 540 kB, 139 kB en gzip), errores de consola.
- Escribe en `NOTAS-MEJORA.md` el plan concreto de las fases 1 a 7 con lo que vas a hacer y cómo vas a verificarlo. Muéstraselo al usuario y sigue.

### Fase 1: narrativa de scroll de nivel premio
- Lenis para scroll suave, sincronizado con GSAP ScrollTrigger en un solo `requestAnimationFrame`.
- Cada paso con entrada, pausa y salida (pin + scrub). Textos con SplitText en línea o palabra (sutil, sin rebotes).
- Indicador de progreso de los 5 pasos (lateral o inferior, que se pueda pulsar y llegar con teclado).
- Snap suave entre pasos sin secuestrar el scroll; la rueda y el trackpad tienen que sentirse naturales.
- Respeta `prefers-reduced-motion`: cortes directos entre tomas, sin scroll suave.

### Fase 2: mostrar el producto (lo más importante)
- **Ruteo real a la vista**: en el paso 1, en vez de que las cajas vuelen, el camión **recorre la ruta óptima** por las calles: sale, recoge en cada almacén (Haina → Herrera → Los Alcarrizos o el orden que dé la ruta más corta en este mapa) y vuelve a la avenida. La ruta se dibuja como una línea luminosa (estilo Madar) que se va trazando con el scroll; en cada parada las cajas suben al camión con una animación corta y satisfactoria.
- **Antes contra después**: un momento que muestre 3 camiones semivacíos haciendo 3 viajes frente a 1 camión lleno haciendo 1. Puede ser pantalla dividida o fantasmas translúcidos que se funden en uno.
- **Ocupación**: medidor 3D integrado en el camión (relleno por nivel) sincronizado con las barras del panel; contadores que suben con el scroll.
- **Reparto del costo**: cada bloque de empresa se resalta mientras su monto cuenta hacia arriba en el panel; el ahorro de RD$ 1,216 cierra con un momento claro.
- Mantén los datos de la sección 5. Si agregas una cifra nueva (por ejemplo km recorridos o CO₂ evitado), calcúlala de forma coherente con esos datos y márcala como "dato simulado".

### Fase 3: fidelidad visual
- Oclusión ambiental (N8AO o GTAO), SMAA, bloom muy sutil solo en faros y luces. Todo escalable: lo primero que se apaga si bajan los fps.
- Sombras de contacto suaves bajo camión y carros; materiales con variación procedural (asfalto con grano y parches, concreto, zinc). Sin texturas pesadas: genéralas en shader o canvas.
- Iluminación de mañana tropical (sol cálido, cielo con calima); opcional, un modo de atardecer al final de la historia.
- Contexto dominicano con buen gusto: palmas, un colmado, guaguas y motores en el tráfico, señales en español. Todo en el mismo estilo limpio; nada de logos ni marcas reales.
- Camión: más definición en la cabina (bisel, vidrios con reflejo del entorno, limpiaparabrisas), suspensión que se balancea un poco al frenar y arrancar.

### Fase 4: interacción
- Pasar el mouse o tocar una empresa en el panel resalta sus cajas y su almacén en 3D, y al revés.
- En el hero, órbita limitada al arrastrar (con retorno elástico) y parallax de mouse más rico.
- Cursor y estados de foco visibles; todo usable con teclado.

### Fase 5: rendimiento (no negociable)
- Objetivo: 60 fps en un portátil con gráficos integrados recientes y 30 fps o más en un móvil de gama media. Mide antes y después de cada fase.
- Instancing o BatchedMesh para lo repetido, unir geometrías estáticas (BufferGeometryUtils), frustum culling, sin crear objetos dentro del bucle, sin tocar el DOM por cuadro salvo `transform`.
- Pausa el render cuando la pestaña no está visible. Conserva la calidad adaptable actual y extiéndela a los efectos nuevos.
- Opcional si da tiempo: `WebGPURenderer` con respaldo WebGL y shaders en TSL.
- Peso: que `prototipo.html` siga funcionando sin internet; si pasa de unos 2 MB, explica por qué vale la pena.

### Fase 6: móvil, accesibilidad y respaldo
- Móvil: tomas propias (`TOMAS_MOVIL`), texto abajo y escena arriba, toques grandes.
- Contraste AA en todo el texto, `aria` en el indicador de pasos, `prefers-reduced-motion` completo.
- Sin WebGL: imagen fija del momento clave (genérala tú desde la escena) en vez del aviso actual.

### Fase 7: la landing alrededor del hero (inspirada en las tres plantillas)
- Después de la salida del camión, continúa la página con secciones en HTML/CSS (sin 3D pesado) en el orden de las referencias: contadores (datos simulados y marcados así), proceso en 3 pasos, beneficios para empresas y para transportistas en dos columnas, preguntas frecuentes y cierre con CTA.
- Mapa de puntos de RD con pines (Fase 2 o aquí, donde funcione mejor la narrativa), insignia circular giratoria y botón "Rastrear envío" en la barra.
- Nada de testimonios ni logos de clientes inventados: si hace falta el espacio, ponlo como bloque vacío marcado "Espacio para testimonios reales".
- Una sola animación de entrada bien pensada por sección; nada de "fade-up" repetido en todo.

## 8. Cómo verificas cada fase

- Abre la página y revisa con capturas en 1440×900 y 390×844 de los 5 pasos (Playwright con `npx` o la herramienta de navegador que tengas). Míralas tú antes de decir que algo está listo.
- Consola sin errores ni advertencias. Fps medidos con `?debug` y anotados en `NOTAS-MEJORA.md` (antes → después).
- Actualiza el `README.md` de la carpeta con lo nuevo y cómo correrlo.
- Si algo no se pudo hacer o empeora el rendimiento, dilo claramente y propón la alternativa; no lo escondas.

## 9. Reglas de trabajo

- Usa las skills y plugins que tengas instalados cuando ayuden (por ejemplo, planificación, verificación, diseño frontend y Figma).
- Comentarios del código en español, cortos, explicando el porqué.
- No inventes datos, versiones ni APIs: si dudas, revisa la documentación o el código de three/GSAP.
- No copies modelos, código ni diseño de las referencias, salvo lo que su licencia permita (MIT), y da el crédito en el README.
- Antes de algo destructivo (borrar archivos, cambiar dependencias grandes, reescribir un módulo entero), avísale al usuario en una línea y sigue con lo más seguro.
- Al cerrar la sesión: resumen de 5 líneas máximo con lo hecho, el último commit y lo que recomiendas para la siguiente.
