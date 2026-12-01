# Prototipo: hero 3D de la landing

Prueba de concepto para el rediseño de la landing de la Plataforma Digital de Optimización Logística. Es independiente del repositorio de desarrollo y no toca el código del proyecto.

La escena cuenta el producto en cinco pasos mientras se baja por la página:

1. **Inicio**: el camión espera al principio de la ruta.
2. **Tres empresas, una sola ruta**: el camión recorre la ruta más corta y recoge en Haina, Herrera y Los Alcarrizos. La ruta se dibuja detrás de él como una línea luminosa, y en cada parada las cajas de esa empresa saltan a la caja. El panel marca la empresa que se está recogiendo.
3. **Ocupación**: tres camiones que irían al 24 %, 28 % y 20 % del peso se juntan en uno al 72 %. Un medidor sube dentro de la caja mientras cuentan las cifras de peso (3,600 de 5,000 kg) y volumen (14 de 24 m³).
4. **Reparto**: cada empresa se ilumina a su turno mientras su monto cuenta: RD$ 2,369.83, RD$ 2,457.60 y RD$ 1,316.57. El ahorro de RD$ 1,216 cierra con un pulso.
5. **Salida**: el camión arranca y aparece la llamada a crear cuenta.

Después sigue la landing en HTML: proceso en 3 pasos, cifras de la ruta de ejemplo, mapa de puntos del Gran Santo Domingo, beneficios para empresas y para transportistas, preguntas frecuentes, un espacio para testimonios reales y el cierre con el rastreo de envíos.

Todos los datos son simulados.

## Verlo

- **Sin instalar nada**: abre `prototipo.html` en el navegador. Es un solo archivo, ya compilado, y funciona sin internet (sin red usa las fuentes del sistema).
- **Para editarlo**:

```bash
npm install
npm run dev      # servidor local con recarga
npm run build    # genera dist/index.html (un solo archivo); se copia a prototipo.html
```

En Windows, si `npm install` no instala Vite, revisa que `NODE_ENV` no esté en `production`.

### Parámetros de la URL

| Parámetro | Qué hace |
|---|---|
| `?debug` | Panel con fps, peor cuadro, draw calls, triángulos y memoria. Expone las tomas en `window.__TOMAS` para ajustarlas en vivo. |
| `?fijo` | Apaga la calidad adaptable, para medir cada efecto. |
| `?sin3d` | Muestra el respaldo sin WebGL (imagen fija). |

## Cómo está hecho

- **Base**: three.js 0.187, Vite 6 y `vite-plugin-singlefile`. JavaScript plano.
- **Scroll**: Lenis y GSAP ScrollTrigger en un solo bucle (`gsap.ticker`), que también dibuja la escena.
  - Cada sección es alta y su panel queda fijo: entra, se queda quieto mientras pasa lo de ese paso y sale.
  - Indicador de pasos a la derecha, usable con teclado, y snap suave solo cuando el scroll se detiene.
  - Títulos con SplitText por línea.
- **Archivos**:

| Archivo | Contenido |
|---|---|
| `src/scroll.js` | Lenis, mesetas por paso, indicador, entrada y salida de paneles, snap. |
| `src/main.js` | Tomas de cámara, plan del recorrido (tramos y paradas), carga de cajas, antes contra después, medidor, reparto, etiquetas 3D, foco por empresa, órbita del hero, suspensión y calidad adaptable. |
| `src/escena.js` | Camión (piezas fijas unidas por material), ruta única (`CurvePath`) y su línea luminosa con shader propio, cajas, copias del "antes" y medidor. |
| `src/entorno.js` | Avenida y transversal con asfalto y aceras generados en canvas, almacenes, edificios, árboles, palmas, colmado, tráfico (carros, guagua y motores) y sombras de nubes. |
| `src/post.js` | Bloom con umbral HDR y SMAA (`postprocessing`). |
| `src/landing.js` | Secciones después del hero, mapa de puntos en SVG, contadores y rastreo de prototipo. |
| `src/debug.js` | Panel de `?debug`. |

- **Calidad adaptable**: arranca a la resolución nativa (mínimo 1.5x). Si los fps caen de 50 durante dos segundos seguidos, apaga primero el bloom, después las sombras, y por último baja la resolución de a 0.25x. Recupera cada escalón cuando sobra rendimiento.
- **Pausa**: el 3D no se dibuja cuando la landing lo tapa, ni con la pestaña oculta.
- **Accesibilidad**:
  - con `prefers-reduced-motion` no hay scroll suave, snap, órbita ni animaciones de texto, y la cámara salta directo a cada toma;
  - contraste AA revisado;
  - filas de empresa enfocables;
  - preguntas frecuentes con `<details>`.
- **Sin WebGL**: se muestra una imagen fija del momento clave, generada desde la escena (`src/respaldo.jpg`).

Las mediciones de cada fase y las decisiones (por qué no hay oclusión ambiental, por ejemplo) están en `NOTAS-MEJORA.md`.

## Créditos y referencias

Referencias de técnica, sin copiar diseño, modelos ni código:

- [Madar](https://madarplatform.com/en): la ruta luminosa como hilo conductor.
- [Shopify Editions](https://www.shopify.com/editions/spring2026): entrada, pausa y salida por sección.
- [Bruno Simon](https://bruno-simon.com/): mundo pequeño y legible.
- Codrops (arquitectura de Trionn): GSAP, ScrollTrigger, Lenis y three en un solo bucle.
- Plantillas Cargon, Logistiq y Translo: solo la estructura de la landing (pastillas sobre los títulos, contadores, proceso por pasos, mapa de puntos con pines, insignia giratoria, botón con flecha en círculo y palabra gigante de contorno).

Librerías:

| Librería | Licencia |
|---|---|
| three.js | MIT |
| GSAP | licencia estándar sin costo de GSAP |
| Lenis | MIT |
| postprocessing | Zlib |

## Pendiente antes de llevarlo al proyecto

- Revisión del equipo sobre colores (la paleta v2 aún no está aprobada).
- Probar en móviles de gama media reales. Aquí solo se simuló con la CPU frenada 4x.
- Decidir si se integra como componente React dentro del frontend o se queda como página aparte.
