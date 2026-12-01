// Panel de diagnóstico (solo con ?debug en la URL): fps, draw calls, triángulos y memoria.
// Se carga con import() dinámico para que la página normal no lo ejecute.
export function crearDebug(renderer) {
  const el = document.createElement('pre')
  el.style.cssText = 'position:fixed;right:8px;top:80px;z-index:99;margin:0;padding:8px 10px;background:rgb(21 24 30/.85);color:#a2ecf6;font:12px/1.4 ui-monospace,monospace;border-radius:6px;pointer-events:none'
  document.body.appendChild(el)
  renderer.info.autoReset = false // se cuentan las llamadas de todos los pases del cuadro (también postproceso)
  let frames = 0, t0 = performance.now(), peor = 0, previo = t0
  const datos = { fps: 0, peor: 0, calls: 0, tris: 0 }
  window.__debug = datos // para leerlo desde Playwright al medir
  return {
    antes() { renderer.info.reset() },
    despues() {
      const ahora = performance.now()
      peor = Math.max(peor, ahora - previo); previo = ahora
      frames++
      if (ahora - t0 < 500) return
      const { render, memory, programs } = renderer.info
      Object.assign(datos, { fps: Math.round((frames * 1000) / (ahora - t0)), peor: Math.round(peor), calls: render.calls, tris: render.triangles })
      const heap = performance.memory ? ` · heap ${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB` : ''
      el.textContent = `${datos.fps} fps (peor cuadro ${datos.peor} ms)\n${render.calls} draw calls · ${(render.triangles / 1000).toFixed(0)}k triángulos\n${memory.geometries} geometrías · ${memory.textures} texturas · ${programs?.length ?? 0} shaders${heap}\npixel ratio ${renderer.getPixelRatio().toFixed(2)}`
      frames = 0; t0 = ahora; peor = 0
    },
  }
}
