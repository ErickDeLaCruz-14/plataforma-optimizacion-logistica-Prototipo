// Motor del prototipo: el scroll dirige la cámara y el estado de la escena (guion de 5 tomas).
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { construirEscena, luces, EMPRESAS, COLORES } from './escena.js'

const reducirMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches

// Una toma por sección. reunir: la carga entra al camión; abrir: techo y pared levantados; salir: el camión arranca.
const TOMAS = [
  { cam: [15, 5.5, 18], mira: [-3.2, 1.6, 0], reunir: 0, abrir: 0, salir: 0, etiquetas: null },
  { cam: [-7, 26, 30], mira: [-10, 0, -1.5], reunir: 0.62, abrir: 1, salir: 0, etiquetas: 'kg' },
  { cam: [5.5, 12, 15.5], mira: [-2.8, 1.4, 0], reunir: 1, abrir: 1, salir: 0, etiquetas: null },
  { cam: [-2, 12, 18], mira: [-3.6, 1.6, 0], reunir: 1, abrir: 1, salir: 0, etiquetas: 'monto' },
  { cam: [40, 6, 20], mira: [21, 1.6, 0], reunir: 1, abrir: 0, salir: 1, etiquetas: null },
]
const RECORRIDO = 26

const suave = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mezclar = (a, b, t) => a + (b - a) * t
const mezclarV = (a, b, t) => a.map((v, i) => mezclar(v, b[i], t))

function crearRenderer(lienzo) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' })
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.toneMappingExposure = 1.05
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFSoftShadowMap
  return r
}

function webglDisponible() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

// Progreso continuo 0..4 según qué sección ocupa el centro de la pantalla.
function progresoScroll(secciones) {
  const centro = innerHeight / 2
  for (let i = 0; i < secciones.length - 1; i++) {
    const a = secciones[i].getBoundingClientRect(), b = secciones[i + 1].getBoundingClientRect()
    const ca = a.top + a.height / 2, cb = b.top + b.height / 2
    if (centro <= cb) return i + limitar((centro - ca) / (cb - ca))
  }
  return secciones.length - 1
}

function tomaEn(p) {
  const i = Math.min(Math.floor(p), TOMAS.length - 2), t = suave(limitar(p - i))
  const a = TOMAS[i], b = TOMAS[i + 1]
  return {
    cam: mezclarV(a.cam, b.cam, t), mira: mezclarV(a.mira, b.mira, t),
    reunir: mezclar(a.reunir, b.reunir, t), abrir: mezclar(a.abrir, b.abrir, t), salir: mezclar(a.salir, b.salir, t),
    etiquetas: (t < 0.5 ? a : b).etiquetas, cerca: Math.abs(p - Math.round(p)) < 0.28,
  }
}

function crearEtiquetas(contenedor) {
  return EMPRESAS.map((e) => {
    const el = document.createElement('div')
    el.className = 'etiqueta'
    el.style.borderLeft = `4px solid ${COLORES[e.id]}`
    contenedor.appendChild(el)
    return { el, e }
  })
}

function aplicarEscena(objs, estado) {
  const { camion, paredes, cajas, rutas } = objs
  camion.position.x = suave(limitar(estado.salir)) * RECORRIDO
  const ab = suave(limitar(estado.abrir))
  paredes.techo.position.y = 3.6 + ab * 2.6
  paredes.techo.material.opacity = 1 - ab * 0.85
  paredes.frente.position.y = 2.3 - ab * 0.2
  paredes.frente.rotation.x = ab * 1.2
  paredes.frente.position.z = 1.25 + ab * 0.9
  paredes.frente.material.opacity = 1 - ab * 0.9
  paredes.franja.material.opacity = 1 - ab * 0.9
  for (const r of rutas) { const o = 1 - limitar(estado.reunir * 1.4); r.guiones.material.opacity = o; r.punto.material.opacity = 0.35 * o }
  const tramo = 1 - 0.16 * 2 - 0.025 * 6
  for (const c of cajas) {
    const t = suave(limitar((estado.reunir - c.retraso) / tramo))
    const fin = c.destino.clone().add(camion.position)
    const alto = Math.max(c.inicio.y, fin.y) + 5
    const ctrl = new THREE.Vector3((c.inicio.x + fin.x) / 2, alto, (c.inicio.z + fin.z) / 2)
    const p = new THREE.Vector3().copy(c.inicio).multiplyScalar((1 - t) ** 2).addScaledVector(ctrl, 2 * (1 - t) * t).addScaledVector(fin, t * t)
    c.malla.position.copy(p)
    c.malla.rotation.y = (1 - t) * 0.6
  }
}

function moverEtiquetas(etiquetas, objs, estado, camara) {
  const v = new THREE.Vector3()
  etiquetas.forEach(({ el, e }, i) => {
    const propias = objs.cajas.filter((c) => c.empresa === e.id)
    v.set(0, 0, 0); for (const c of propias) v.add(c.malla.position); v.divideScalar(propias.length); v.y += 0.9
    v.project(camara)
    const visible = estado.etiquetas && estado.cerca && v.z < 1
    el.style.opacity = visible ? '1' : '0'
    if (!visible) return
    el.innerHTML = estado.etiquetas === 'kg' ? `${e.nombre} · ${e.lugar}<b>${e.kg} · ${e.m3}</b>` : `${e.nombre}<b>${e.monto}</b>`
    // Escalonadas en vertical para que no se monten, y siempre dentro de la pantalla.
    const x = Math.min(Math.max((v.x * 0.5 + 0.5) * innerWidth, 96), innerWidth - 96)
    const y = Math.max((-v.y * 0.5 + 0.5) * innerHeight - i * 46, 120)
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
  })
}

// Calidad adaptable: si baja de 40 fps, primero baja la resolución y luego apaga sombras.
function crearCalidad(renderer, indicador) {
  let frames = 0, acumulado = 0, nivel = 0
  return (dt) => {
    frames++; acumulado += dt
    if (acumulado < 2) return
    const fps = frames / acumulado; frames = 0; acumulado = 0
    if (fps < 40 && nivel === 0) { renderer.setPixelRatio(1); nivel = 1 }
    else if (fps < 40 && nivel === 1) { renderer.shadowMap.enabled = false; nivel = 2 }
    indicador.textContent = `${Math.round(fps)} fps · calidad ${['alta', 'media', 'baja'][nivel]}`
  }
}

function iniciar() {
  const lienzo = document.getElementById('escena')
  if (!webglDisponible()) { document.documentElement.classList.add('sin-3d'); document.getElementById('respaldo').hidden = false; return }
  const renderer = crearRenderer(lienzo)
  const escena = new THREE.Scene()
  escena.background = new THREE.Color(COLORES.fondo)
  escena.fog = new THREE.Fog(COLORES.fondo, 38, 95)
  escena.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  escena.environmentIntensity = 0.55
  luces(escena)
  const objs = construirEscena(escena)
  const camara = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 200)
  const secciones = [...document.querySelectorAll('[data-paso]')]
  const etiquetas = crearEtiquetas(document.getElementById('etiquetas'))
  const medirCalidad = crearCalidad(renderer, document.getElementById('calidad'))
  const raton = { x: 0, y: 0 }
  addEventListener('pointermove', (ev) => { raton.x = ev.clientX / innerWidth - 0.5; raton.y = ev.clientY / innerHeight - 0.5 })
  // En móvil el texto ocupa la mitad inferior: se abre el lente y se sube la escena.
  const ajustar = () => {
    renderer.setSize(innerWidth, innerHeight, false)
    camara.aspect = innerWidth / innerHeight
    const movil = innerWidth < 600
    camara.fov = movil ? 48 : 32
    if (movil) camara.setViewOffset(innerWidth, innerHeight, innerWidth * 0.3, innerHeight * 0.24, innerWidth, innerHeight)
    else camara.clearViewOffset()
    camara.updateProjectionMatrix()
  }
  addEventListener('resize', ajustar); ajustar()

  const actual = { ...tomaEn(0) }
  let previo = performance.now()
  renderer.setAnimationLoop((ahora) => {
    const dt = Math.min(0.1, (ahora - previo) / 1000); previo = ahora
    const meta = tomaEn(progresoScroll(secciones))
    const k = reducirMovimiento ? 1 : 1 - Math.exp(-dt * 5)
    for (const clave of ['reunir', 'abrir', 'salir']) actual[clave] = mezclar(actual[clave], meta[clave], k)
    actual.cam = mezclarV(actual.cam, meta.cam, k); actual.mira = mezclarV(actual.mira, meta.mira, k)
    actual.etiquetas = meta.etiquetas; actual.cerca = meta.cerca
    aplicarEscena(objs, actual)
    const empuje = reducirMovimiento ? 0 : 1
    camara.position.set(actual.cam[0] + raton.x * 1.2 * empuje, actual.cam[1] - raton.y * 0.6 * empuje, actual.cam[2])
    camara.lookAt(...actual.mira)
    renderer.render(escena, camara)
    moverEtiquetas(etiquetas, objs, actual, camara)
    medirCalidad(dt)
  })
}

iniciar()
