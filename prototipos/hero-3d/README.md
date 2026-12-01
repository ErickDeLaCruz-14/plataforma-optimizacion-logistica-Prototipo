# Prototipo: hero 3D de la landing

Prueba de concepto para el rediseño de la landing de la Plataforma Digital de Optimización Logística. Es independiente del repositorio de desarrollo: no toca el código del proyecto.

La escena cuenta la idea central en cinco pasos mientras se baja por la página:

1. **Inicio**: un camión listo y tres empresas con media carga cada una.
2. **Consolidar**: la carga de Haina, Herrera y Los Alcarrizos viaja por sus rutas hasta el mismo camión.
3. **Ocupación**: el camión queda al 72 % del peso (3,600 de 5,000 kg) y al 58 % del volumen (14 de 24 m³).
4. **Pagar**: cada empresa paga según toneladas-kilómetro; el ahorro frente a tres envíos sueltos es de RD$ 1,216.
5. **Salida**: el camión arranca y aparece la llamada a crear cuenta.

Los datos son simulados.

## Verlo

- Sin instalar nada: abre `prototipo.html` en el navegador (es un solo archivo, ya compilado).
- Para editarlo:

```bash
npm install
npm run dev      # servidor local con recarga
npm run build    # genera dist/index.html (un solo archivo)
```

## Cómo está hecho

- three.js 0.180 con Vite 6 y `vite-plugin-singlefile`.
- `src/escena.js`: camión, cajas, rutas y luces. Colores tomados de la propuesta v2 (rojo `#82031a`, teal por empresa).
- `src/main.js`: tomas de cámara por sección (`TOMAS`), animación de las cajas, etiquetas HTML proyectadas desde 3D.
- Nitidez: dibuja a la resolución nativa de la pantalla (mínimo 1.5x en pantallas comunes, para bordes limpios). Si los fps bajan de 50 reduce de a 0.25x, y vuelve a subir cuando sobra rendimiento. Las sombras son lo último que se apaga. El indicador del pie muestra fps y resolución.
- Fluidez: solo redibuja mientras algo se mueve (en reposo la GPU queda libre), las sombras se recalculan solo cuando hay movimiento y siguen a la cámara con un mapa más pequeño y nítido, materiales Standard salvo la laca de la cabina, y las etiquetas no tocan el DOM en cada cuadro.
- Si el navegador no tiene WebGL se muestra un respaldo estático. Respeta `prefers-reduced-motion`.
- En móvil la cámara abre el lente y sube la escena para que el texto quede abajo; las etiquetas flotantes se ocultan porque el panel ya muestra las cifras.

## Pendiente antes de llevarlo al proyecto

- Revisión del equipo sobre colores (la paleta v2 aún no está aprobada).
- Probar rendimiento en equipos de gama baja reales.
- Decidir si se integra como componente React dentro del frontend o se queda como página aparte.
