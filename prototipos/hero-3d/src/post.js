// Postproceso: bloom sutil solo en lo que brilla de verdad (faros, calaveras y la línea de la ruta, que pasan
// de 1.0 en HDR) y SMAA para los bordes. Escalones de calidad: primero se apaga el bloom, luego las sombras y al
// final baja la resolución. Sin oclusión ambiental: N8AO dejaba la imagen lavada con la niebla y las piezas
// transparentes de esta escena (ver NOTAS-MEJORA.md); el contacto lo dan las sombras y las manchas bajo los vehículos.
import * as THREE from 'three'
import { EffectComposer, RenderPass, EffectPass, SMAAEffect, BloomEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing'

export function crearPost(renderer, escena, camara) {
  renderer.toneMapping = THREE.NoToneMapping // el tono se aplica en el último pase, después del bloom
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType })
  composer.addPass(new RenderPass(escena, camara))
  const tono = () => new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })
  const conBloom = new EffectPass(camara, new BloomEffect({ luminanceThreshold: 1, luminanceSmoothing: 0.15, intensity: 0.55, mipmapBlur: true, radius: 0.55 }), tono())
  const sinBloom = new EffectPass(camara, tono())
  sinBloom.enabled = false
  composer.addPass(conBloom)
  composer.addPass(sinBloom)
  composer.addPass(new EffectPass(camara, new SMAAEffect()))

  const estado = { bloom: true }
  return {
    estado,
    render: (dt) => composer.render(dt),
    setSize: (w, h) => composer.setSize(w, h, false),
    bloom(on) { estado.bloom = on; conBloom.enabled = on; sinBloom.enabled = !on },
  }
}
