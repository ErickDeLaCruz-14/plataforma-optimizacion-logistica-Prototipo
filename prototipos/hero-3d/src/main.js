// Motor del prototipo: el scroll dirige la cámara y el estado de la escena (guion de 5 tomas).
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { construirEscena, luces, animarRutas, EMPRESAS, COLORES } from './escena.js'

const reducirMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches

// Una toma por sección. reunir: la carga entra al camión; abrir: techo y pared levantados; salir: el camión arranca.
const TOMAS = [
  { cam: [15, 5.5, 18], mira: [-3.2, 1.6, 0], reunir: 0, abrir: 0, salir: 0, etiquetas: null },
  { cam: [-11.6, 34, 37], mira: [-14.6, 0, -1.5], reunir: 0.62, abrir: 1, salir: 0, etiquetas: 'kg' },
  { cam: [5.5, 12, 15.5], mira: [-2.8, 1.4, 0], reunir: 1, abrir: 1, salir: 0, etiquetas: null },
  { cam: [-2, 12, 18], mira: [-3.6, 1.6, 0], reunir: 1, abrir: 1, salir: 0, etiquetas: 'monto' },
  { cam: [40, 6, 20], mira: [21, 1.6, 0], reunir: 1, abrir: 0, salir: 1, etiquetas: null },
]
// En móvil la toma de consolidación necesita alejarse más para que quepan almacenes y camión.
const TOMAS_MOVIL = TOMAS.map((t, i) => (i === 1 ? { ...t, cam: [-12, 44, 48], mira: [-16, 0, -1.5] } : t))
const RECORRIDO = 26

const suave = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mezclar = (a, b, t) => a + (b - a) * t
const mezclarV = (a, b, t) => a.map((v, i) => mezclar(v, b[i], t))

function crearRenderer(lienzo) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' })
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.toneMappingExposure = 1.05
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFShadowMap
  r.shadowMap.autoUpdate = false // solo se recalculan cuando algo se mueve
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
  const T = innerWidth < 600 ? TOMAS_MOVIL : TOMAS
  const i = Math.min(Math.floor(p), T.length - 2), t = suave(limitar(p - i))
  const a = T[i], b = T[i + 1]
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

const _fin = new THREE.Vector3(), _ctrl = new THREE.Vector3(), _v = new THREE.Vector3()

function aplicarEscena(objs, estado) {
  const { camion, paredes, cajas, rutas, llantas } = objs
  camion.position.x = suave(limitar(estado.salir)) * RECORRIDO
  for (const r of llantas) r.rotation.y = -camion.position.x / 0.5 // ruedan al avanzar
  const ab = suave(limitar(estado.abrir))
  paredes.techo.position.y = 3.6 + ab * 2.6
  paredes.techo.material.opacity = 1 - ab * 0.85
  paredes.frente.position.y = 2.3 - ab * 0.2
  paredes.frente.rotation.x = ab * 1.2
  paredes.frente.position.z = 1.25 + ab * 0.9
  paredes.frente.material.opacity = 1 - ab * 0.9
  paredes.franja.material.opacity = 1 - ab * 0.9
  paredes.rotulo.material.opacity = 1 - ab
  const o = 1 - limitar(estado.reunir * 1.4)
  objs.visRutas = o
  for (const r of rutas) { r.guiones.material.opacity = o; r.punto.material.opacity = 0.35 * o }
  const tramo = 1 - 0.16 * 2 - 0.025 * 6
  for (const c of cajas) {
    const t = suave(limitar((estado.reunir - c.retraso) / tramo))
    const fin = _fin.copy(c.destino).add(camion.position)
    _ctrl.set((c.inicio.x + fin.x) / 2, Math.max(c.inicio.y, fin.y) + 5, (c.inicio.z + fin.z) / 2)
    c.malla.position.copy(c.inicio).multiplyScalar((1 - t) ** 2).addScaledVector(_ctrl, 2 * (1 - t) * t).addScaledVector(fin, t * t)
    c.malla.rotation.y = (1 - t) * 0.6
  }
}

function moverEtiquetas(etiquetas, objs, estado, camara) {
  const v = _v
  etiquetas.forEach(({ el, e }, i) => {
    const zona = estado.etiquetas === 'kg'
    if (zona) v.set(e.origen[0] + 0.5, 2.4, e.origen[2] + 0.5) // la zona se marca en el punto de recogida
    else {
      const propias = objs.cajas.filter((c) => c.empresa === e.id)
      v.set(0, 0, 0); for (const c of propias) v.add(c.malla.position); v.divideScalar(propias.length); v.y += 0.9
    }
    v.project(camara)
    const visible = estado.etiquetas && estado.cerca && v.z < 1
    const op = visible ? '1' : '0'
    if (el.style.opacity !== op) el.style.opacity = op
    if (!visible) return
    if (el.dataset.modo !== estado.etiquetas) { // tocar el DOM solo cuando cambia el contenido
      el.innerHTML = zona ? e.lugar : `${e.nombre}<b>${e.monto}</b>`
      el.classList.toggle('etiqueta--zona', zona)
      el.dataset.modo = estado.etiquetas
    }
    // Escalonadas en vertical para que no se monten, y siempre dentro de la pantalla.
    const x = Math.min(Math.max((v.x * 0.5 + 0.5) * innerWidth, 96), innerWidth - 96)
    const y = Math.max((-v.y * 0.5 + 0.5) * innerHeight - (zona ? 0 : i * 46), 120)
    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`
  })
}

// Calidad adaptable. Arranca nítido (resolución nativa, mínimo 1.5x para suavizar bordes en pantallas 1x)
// y solo baja un escalón si los fps caen; si sobran, vuelve a subir. Las sombras son lo último que se apaga.
function crearCalidad(renderer, indicador) {
  const tope = Math.min(Math.max(devicePixelRatio, 1.5), 2)
  const piso = Math.max(1, Math.min(devicePixelRatio, 2) * 0.75)
  let escala = tope, frames = 0, acumulado = 0, holgura = 0, calentando = 1.5 // los primeros cuadros compilan shaders: no cuentan
  renderer.setPixelRatio(escala)
  const mostrar = (fps) => { indicador.textContent = `${fps ? Math.round(fps) + ' fps · ' : ''}${escala.toFixed(2)}x${renderer.shadowMap.enabled ? '' : ' · sin sombras'}` }
  mostrar()
  return (dt) => { // solo se llama en cuadros que sí se dibujaron
    if (calentando > 0) { calentando -= dt; return false }
    frames++; acumulado += dt
    if (acumulado < 1) return false
    const fps = frames / acumulado; frames = 0; acumulado = 0
    const antes = escala + (renderer.shadowMap.enabled ? 10 : 0)
    if (fps < 50) {
      holgura = 0
      if (escala > piso) { escala = Math.max(piso, escala - 0.25); renderer.setPixelRatio(escala) }
      else if (fps < 42 && renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false }
    } else if (fps > 58 && escala < tope && ++holgura >= 3) {
      holgura = 0; escala = Math.min(tope, escala + 0.25); renderer.setPixelRatio(escala)
    }
    mostrar(fps)
    return antes !== escala + (renderer.shadowMap.enabled ? 10 : 0) // true: hay que redibujar (el lienzo se reinició)
  }
}

function iniciar() {
  const lienzo = document.getElementById('escena')
  if (!webglDisponible()) { document.documentElement.classList.add('sin-3d'); document.getElementById('respaldo').hidden = false; return }
  const renderer = crearRenderer(lienzo)
  const escena = new THREE.Scene()
  escena.background = new THREE.Color(COLORES.cielo)
  escena.fog = new THREE.Fog(COLORES.cielo, 55, 140) // horizonte azul pálido, como cielo con calima
  escena.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  escena.environmentIntensity = 0.55
  const sol = luces(escena)
  const objs = construirEscena(escena)
  const camara = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 200)
  const secciones = [...document.querySelectorAll('[data-paso]')]
  const etiquetas = crearEtiquetas(document.getElementById('etiquetas'))
  const medirCalidad = crearCalidad(renderer, document.getElementById('calidad'))
  const raton = { x: 0, y: 0 }, ratonSuave = { x: 0, y: 0 }
  let debug = null
  if (new URLSearchParams(location.search).has('debug')) import('./debug.js').then((m) => { debug = m.crearDebug(renderer) })
  let sucio = true // obliga a dibujar el siguiente cuadro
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
    sucio = true
  }
  addEventListener('resize', ajustar); ajustar()

  const actual = { ...tomaEn(0) }
  let previo = performance.now(), reloj = 0, xCamion = 0
  const ambiente = !reducirMovimiento // tráfico, nubes, humo y rutas animadas
  renderer.setAnimationLoop((ahora) => {
    const dt = Math.min(0.1, (ahora - previo) / 1000); previo = ahora
    const meta = tomaEn(progresoScroll(secciones))
    const k = reducirMovimiento ? 1 : 1 - Math.exp(-dt * 5)
    // Cuánto falta para llegar a la toma: si es casi nada, no se redibuja (ahorra GPU y batería).
    let falta = Math.abs(meta.reunir - actual.reunir) + Math.abs(meta.abrir - actual.abrir) + Math.abs(meta.salir - actual.salir)
    for (let i = 0; i < 3; i++) falta += Math.abs(meta.cam[i] - actual.cam[i]) + Math.abs(meta.mira[i] - actual.mira[i])
    const empuje = reducirMovimiento ? 0 : 1
    const kr = 1 - Math.exp(-dt * 6)
    falta += Math.abs(raton.x * empuje - ratonSuave.x) + Math.abs(raton.y * empuje - ratonSuave.y)
    if (meta.etiquetas !== actual.etiquetas || meta.cerca !== actual.cerca) sucio = true
    if (falta < 0.0008 && !sucio && !ambiente) return
    reloj += dt

    const escenaCambia = falta > 0.0008
    for (const clave of ['reunir', 'abrir', 'salir']) actual[clave] = mezclar(actual[clave], meta[clave], k)
    actual.cam = mezclarV(actual.cam, meta.cam, k); actual.mira = mezclarV(actual.mira, meta.mira, k)
    actual.etiquetas = meta.etiquetas; actual.cerca = meta.cerca
    ratonSuave.x = mezclar(ratonSuave.x, raton.x * empuje, kr); ratonSuave.y = mezclar(ratonSuave.y, raton.y * empuje, kr)
    aplicarEscena(objs, actual)
    const rapidez = limitar(Math.abs(objs.camion.position.x - xCamion) / Math.max(dt, 1e-3) / 8); xCamion = objs.camion.position.x
    if (ambiente) { objs.animarEntorno(reloj, dt, actual.mira[0]); objs.humo(dt, objs.camion, rapidez) }
    animarRutas(objs.rutas, ambiente ? reloj : 0, objs.visRutas)
    camara.position.set(actual.cam[0] + ratonSuave.x * 1.2, actual.cam[1] - ratonSuave.y * 0.6, actual.cam[2])
    camara.lookAt(...actual.mira)
    // El sol y su sombra acompañan a lo que se está mirando.
    sol.position.set(actual.mira[0] - 8, 30, 18); sol.target.position.set(actual.mira[0] + 4, 0, 0)
    if (escenaCambia || sucio) renderer.shadowMap.needsUpdate = true
    debug?.antes()
    renderer.render(escena, camara)
    debug?.despues()
    moverEtiquetas(etiquetas, objs, actual, camara)
    sucio = medirCalidad(dt)
  })
}

iniciar()
