// Motor del prototipo: el scroll dirige la cámara y el estado de la escena (guion de 5 tomas).
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import gsap from 'gsap'
import { crearScroll } from './scroll.js'
import { crearPost } from './post.js'
import { crearLanding } from './landing.js'
import { construirEscena, luces, animarRuta, EMPRESAS, COLORES, RUTA } from './escena.js'

const reducirMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches

// Una toma por sección. abrir: techo y pared levantados para ver la carga; salir: el camión arranca.
// Paso 0: el camión espera al inicio de la ruta. Paso 1: vista aérea de la ruta mientras recoge.
const TOMAS = [
  { cam: [3.5, 4.6, -35], mira: [-12.4, 1.8, -47.5], abrir: 0, salir: 0 },
  { cam: [10, 74, 16], mira: [-17, 0, -26], abrir: 1, salir: 0 },
  { cam: [4, 15, 21], mira: [-1.5, 1.2, -1.8], abrir: 1, salir: 0 },
  { cam: [-0.4, 12, 18], mira: [-2, 1.6, 0], abrir: 1, salir: 0 },
  { cam: [40, 6, 20], mira: [21, 1.6, 0], abrir: 0, salir: 1 },
]
// En móvil las tomas se alejan para que quepa la acción en la mitad de arriba.
const TOMAS_MOVIL = TOMAS.map((t, i) => [
  { ...t, cam: [4, 6, -31] },
  { ...t, cam: [2, 78, 10], mira: [-17, 0, -23] },
  { ...t, cam: [5, 19, 26] },
  t, t,
][i])

const AMPLIA = { cam: [12.4, 21, 67], mira: [7, 1.8, -3] }
const AMPLIA_MOVIL = { cam: [8, 52, 104], mira: [8, 1, -3] }

const suave = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mezclar = (a, b, t) => a + (b - a) * t
const mezclarV = (a, b, t) => a.map((v, i) => mezclar(v, b[i], t))
const cerca = (p, i, ancho) => limitar(1 - Math.abs(p - i) / ancho) // 1 en el paso i, 0 lejos de él

// Plan del recorrido: tramos de manejo (por distancia) y paradas de carga (peso fijo).
// recorrido 0..1 → distancia sobre la ruta y cuánto se ha cargado de cada empresa.
const PARADA = 9
const PLAN = (() => {
  const tramos = []
  let d = 0
  RUTA.paradas.forEach((dp, ie) => { tramos.push({ d0: d, d1: dp, peso: dp - d }, { ie, d: dp, peso: PARADA }); d = dp })
  tramos.push({ d0: d, d1: RUTA.estacionado, peso: RUTA.estacionado - d })
  const total = tramos.reduce((s, t) => s + t.peso, 0)
  let r = 0
  for (const t of tramos) { t.r0 = r; r += t.peso / total; t.r1 = r }
  return tramos
})()
function planEn(r) {
  const cargado = [0, 0, 0]
  let d = 0
  for (const t of PLAN) {
    const u = limitar((r - t.r0) / (t.r1 - t.r0))
    if (t.ie === undefined) { if (r >= t.r0) d = mezclar(t.d0, t.d1, suave(u)) } else cargado[t.ie] = u
  }
  return { d, cargado }
}

function crearRenderer(lienzo) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' })
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.toneMappingExposure = 1.05
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFShadowMap
  r.shadowMap.autoUpdate = false // solo se recalculan cuando algo se mueve
  r.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug') // en producción no lee los registros del compilador (más rápido y sin avisos de terceros)
  return r
}

function webglDisponible() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

function tomaEn(p) {
  const T = innerWidth < 600 ? TOMAS_MOVIL : TOMAS
  const i = Math.min(Math.floor(p), T.length - 2), t = suave(limitar(p - i))
  const a = T[i], b = T[i + 1]
  return { cam: mezclarV(a.cam, b.cam, t), mira: mezclarV(a.mira, b.mira, t), abrir: mezclar(a.abrir, b.abrir, t), salir: mezclar(a.salir, b.salir, t) }
}

// Estado narrativo que no es de cámara: recorrido (paso 1), antes/después y medidor (paso 2), reparto (paso 3).
function narrativa(p, scroll) {
  const f2 = scroll.avance(2), f3 = scroll.avance(3)
  return {
    recorrido: p < 1 ? 0 : scroll.avance(1),
    fantasma: limitar((p - 1.45) / 0.5) * (1 - suave(limitar((f2 - 0.42) / 0.2))) * (p < 2.5 ? 1 : 0),
    juntar: suave(limitar((f2 - 0.18) / 0.36)),
    medidor: p < 2 ? 0 : suave(limitar((f2 - 0.55) / 0.35)),
    reparto: p < 3 ? 0 : f3,
  }
}

const _fin = new THREE.Vector3(), _ctrl = new THREE.Vector3(), _v = new THREE.Vector3(), _t = new THREE.Vector3()
const _cero = new THREE.Vector3(), EJE_Y = new THREE.Vector3(0, 1, 0)

function aplicarEscena(objs, e, p, cabeceo = 0, foco = null) {
  const { camion, paredes, cajas, nivel, fantasmas } = objs
  const plan = planEn(e.recorrido)
  const d = plan.d + suave(limitar(e.salir)) * (RUTA.largo - RUTA.estacionado)
  const u = limitar(d / RUTA.largo, 0, 0.9999) // CurvePath devuelve null justo en 1
  RUTA.curva.getPointAt(u, camion.position); RUTA.curva.getTangentAt(u, _t)
  camion.rotation.set(0, Math.atan2(-_t.z, _t.x), cabeceo)
  camion.updateMatrixWorld()
  for (const r of objs.llantas) r.rotation.y = -d / 0.5 // ruedan al avanzar
  const ab = suave(limitar(e.abrir))
  paredes.techo.position.y = 3.6 + ab * 2.6
  paredes.techo.material.opacity = 1 - ab * 0.85
  paredes.frente.position.y = 2.3 - ab * 0.2
  paredes.frente.rotation.x = ab * 1.2
  paredes.frente.position.z = 1.25 + ab * 0.9
  paredes.frente.material.opacity = 1 - ab * 0.9
  paredes.franja.material.opacity = 1 - ab * 0.9
  paredes.rotulo.material.opacity = 1 - ab
  const separados = e.fantasma > 0.01 && e.juntar < 0.995
  // Cajas: en su pila hasta que el camión para frente a su almacén; luego saltan en arco, una tras otra.
  for (const c of cajas) {
    c.malla.visible = !separados
    const paso = c.n > 1 ? 0.55 / (c.n - 1) : 0
    const t = suave(limitar((plan.cargado[c.ie] - 0.1 - c.k * paso) / 0.35))
    if (t <= 0) { c.malla.position.copy(c.inicio); c.malla.rotation.y = 0; continue }
    camion.localToWorld(_fin.copy(c.destino))
    _ctrl.set((c.inicio.x + _fin.x) / 2, Math.max(c.inicio.y, _fin.y) + 3.2, (c.inicio.z + _fin.z) / 2)
    c.malla.position.copy(c.inicio).multiplyScalar((1 - t) ** 2).addScaledVector(_ctrl, 2 * (1 - t) * t).addScaledVector(_fin, t * t)
    c.malla.rotation.y = mezclar(0, camion.rotation.y, t)
  }
  // Antes contra después: tres camiones a medio llenar en el carril contrario se juntan en el real.
  // Mientras están separados, la carga del real se oculta: cada camión lleva solo la de su empresa.
  fantasmas.forEach((f, i) => {
    f.g.visible = separados
    if (separados) f.g.position.lerpVectors(_v.set(9 + i * 9.5, 0, -4.2), camion.position, e.juntar)
  })
  // Medidor: el nivel sube hasta el 72 % de la altura (el peso usado).
  const visNivel = cerca(p, 2, 0.5) * (e.medidor > 0.01 ? 1 : 0)
  nivel.plano.visible = visNivel > 0.01
  nivel.plano.position.y = 1.04 + e.medidor * 0.72 * nivel.alto
  nivel.mats[0].opacity = 0.28 * visNivel; nivel.mats[1].opacity = 0.9 * visNivel
  // Reparto: cada empresa se ilumina a su turno.
  const resaltes = EMPRESAS.map((_, i) => (e.reparto > i * 0.25 && e.reparto <= (i + 1) * 0.25 ? 1 : 0))
  // Resalte: la empresa en turno del reparto o la que el usuario señala (en el panel o en la escena).
  const brillo = (ie) => (resaltes[ie] || foco === EMPRESAS[ie].id ? 0.75 : 0)
  for (const c of cajas) c.malla.material.emissiveIntensity = mezclar(c.malla.material.emissiveIntensity, brillo(c.ie), 0.2)
  objs.bodegas.forEach((b, ie) => { b.franja.emissiveIntensity = mezclar(b.franja.emissiveIntensity, foco === b.empresa ? 0.7 : 0, 0.2) })
  return { d, plan, resaltes }
}

// Etiquetas HTML proyectadas desde 3D: una por empresa y una del medidor. Solo tocan el DOM al cambiar el texto.
function crearEtiquetas(contenedor) {
  const nueva = (color) => {
    const el = document.createElement('div')
    el.className = 'etiqueta'
    if (color) el.style.borderLeft = `4px solid ${color}`
    contenedor.appendChild(el)
    return { el, texto: '' }
  }
  return { empresas: EMPRESAS.map((e) => ({ ...nueva(COLORES[e.id]), e })), nivel: nueva(COLORES.a) }
}

function ponerEtiqueta(et, texto, pos, camara, desfase = 0) {
  if (texto) { _v.copy(pos).project(camara); if (_v.z > 1) texto = '' }
  const op = texto ? '1' : '0'
  if (et.el.style.opacity !== op) et.el.style.opacity = op
  if (!texto) return
  if (et.texto !== texto) { et.el.innerHTML = texto; et.el.classList.toggle('etiqueta--zona', !texto.includes('<b>')); et.texto = texto }
  // Siempre dentro de la pantalla.
  const x = Math.min(Math.max((_v.x * 0.5 + 0.5) * innerWidth, 96), innerWidth - 96)
  const y = Math.max((-_v.y * 0.5 + 0.5) * innerHeight - desfase, 120)
  et.el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`
}

function moverEtiquetas(et, objs, e, p, camara) {
  const paso = Math.abs(p - Math.round(p)) < 0.28 ? Math.round(p) : -1
  et.empresas.forEach((x, i) => {
    let texto = '', pos = _cero, desfase = 0
    if (paso === 1) { texto = x.e.lugar; pos = _fin.set(x.e.origen[0] + 0.5, 2.4, x.e.origen[2] + 0.5) }
    else if (paso === 2 && e.fantasma > 0.5 && e.juntar < 0.5) { texto = `Viaje solo<b>${x.e.solo} %</b>`; pos = _fin.copy(objs.fantasmas[i].g.position).setY(4.2) }
    else if (paso === 3 && e.reparto > i * 0.25) {
      const propias = objs.cajas.filter((c) => c.empresa === x.e.id)
      pos = _fin.set(0, 0, 0); for (const c of propias) pos.add(c.malla.position); pos.divideScalar(propias.length); pos.y += 0.9
      texto = `${x.e.nombre}<b>${x.e.monto}</b>`; desfase = i * 46 // escalonadas para que no se monten
    }
    ponerEtiqueta(x, texto, pos, camara, desfase)
  })
  ponerEtiqueta(et.nivel, paso === 2 && e.medidor > 0.3 ? 'Peso usado<b>72 %</b>' : '', objs.nivel.plano.getWorldPosition(_fin), camara)
}

// Panel sincronizado con la escena: empresa en curso, contadores, barras y reparto.
function crearPanel() {
  const filasRuta = [...document.querySelectorAll('#consolidar [data-empresa]')]
  const filasPago = [...document.querySelectorAll('#pagar [data-empresa]')]
  const contadores = [...document.querySelectorAll('[data-n]')].map((el) => {
    const fila = el.closest('[data-empresa]')
    return { el, n: +el.dataset.n, dec: +(el.dataset.dec || 0), paso: el.closest('[data-paso]').dataset.paso, turno: fila ? filasPago.indexOf(fila) : 3, previo: '' }
  })
  const barras = [...document.querySelectorAll('.medidor__barra span')].map((el) => ({ el, v: parseFloat(el.style.getPropertyValue('--v')) }))
  const ahorro = document.querySelector('.ahorro')
  const contar = (c, f) => {
    const txt = (c.n * f).toLocaleString('en-US', { minimumFractionDigits: c.dec, maximumFractionDigits: c.dec })
    if (txt !== c.previo) { c.el.textContent = txt; c.previo = txt }
  }
  let previoActiva = -2, previoResalte = '', previoMedidor = -1
  return (e, plan, resaltes) => {
    const activa = e.recorrido > 0.001 && e.recorrido < 0.999 ? plan.cargado.findIndex((c) => c < 1) : -1
    if (activa !== previoActiva) { filasRuta.forEach((f, i) => f.classList.toggle('activa', i === activa)); previoActiva = activa }
    const clave = resaltes.join('')
    if (clave !== previoResalte) { filasPago.forEach((f, i) => f.classList.toggle('activa', !!resaltes[i])); previoResalte = clave }
    for (const c of contadores) contar(c, c.paso === '2' ? e.medidor : limitar((e.reparto - c.turno * 0.25) / 0.2))
    const m = Math.round(e.medidor * 1000)
    if (m !== previoMedidor) { for (const b of barras) b.el.style.transform = `scaleX(${e.medidor})`; previoMedidor = m }
    ahorro.classList.toggle('ahorro--listo', e.reparto >= 0.95)
  }
}

// Foco por empresa: pasar el mouse, tocar o enfocar con teclado una fila del panel resalta sus cajas y su
// almacén; señalar una caja o un almacén en la escena marca su fila. Devuelve el id en foco (o null).
function crearFoco(objs, camara) {
  const filas = [...document.querySelectorAll('[data-empresa]')]
  let desdePanel = null, desdeEscena = null, previo = null
  for (const f of filas) {
    f.tabIndex = 0 // también con teclado
    const id = f.dataset.empresa
    f.addEventListener('pointerenter', () => { desdePanel = id })
    f.addEventListener('pointerleave', () => { if (desdePanel === id) desdePanel = null })
    f.addEventListener('focus', () => { desdePanel = id })
    f.addEventListener('blur', () => { if (desdePanel === id) desdePanel = null })
  }
  const objetivos = [...objs.cajas.map((c) => c.malla), ...objs.bodegas.flatMap((b) => b.g.children)]
  const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2()
  let pendiente = null
  addEventListener('pointermove', (ev) => {
    // Solo cuando el puntero está sobre la escena, no sobre paneles, barra o indicador.
    pendiente = ev.target.closest?.('.panel, .barra, .pasos, a, button') || ev.pointerType !== 'mouse' ? null : ev
    if (!pendiente) desdeEscena = null
  })
  return () => {
    if (pendiente) {
      puntero.set((pendiente.clientX / innerWidth) * 2 - 1, -(pendiente.clientY / innerHeight) * 2 + 1)
      rayo.setFromCamera(puntero, camara)
      desdeEscena = rayo.intersectObjects(objetivos, false).find((h) => h.object.visible)?.object.userData.empresa ?? null
      document.body.style.cursor = desdeEscena ? 'pointer' : ''
      pendiente = null
    }
    const foco = desdePanel ?? desdeEscena
    if (foco !== previo) { for (const f of filas) f.classList.toggle('foco', f.dataset.empresa === foco); previo = foco }
    return foco
  }
}

// Órbita del hero: arrastrar con el mouse gira la cámara un poco alrededor del camión y suelta con un resorte.
function crearOrbita() {
  const o = { yaw: 0, pitch: 0, vy: 0, vp: 0, arrastre: null }
  addEventListener('pointerdown', (ev) => {
    if (ev.pointerType !== 'mouse' || ev.button !== 0 || ev.target.closest('.panel, .barra, .pasos, a, button')) return
    o.arrastre = { x: ev.clientX, y: ev.clientY, yaw: o.yaw, pitch: o.pitch }
  })
  addEventListener('pointermove', (ev) => {
    if (!o.arrastre) return
    o.yaw = limitar(o.arrastre.yaw - (ev.clientX - o.arrastre.x) * 0.004, -0.6, 0.6)
    o.pitch = limitar(o.arrastre.pitch + (ev.clientY - o.arrastre.y) * 0.003, -0.12, 0.25)
  })
  addEventListener('pointerup', () => { o.arrastre = null })
  o.paso = (dt, activa) => {
    if (o.arrastre && activa) return
    o.arrastre = null
    // Resorte críticamente amortiguado de vuelta a la toma.
    for (const [k, v] of [['yaw', 'vy'], ['pitch', 'vp']]) { o[v] += (-o[k] * 40 - o[v] * 12.6) * dt; o[k] += o[v] * dt }
  }
  return o
}

// Calidad adaptable. Arranca con todo (resolución nativa, mínimo 1.5x) y, si los fps caen de 50, baja un escalón:
// primero el bloom, luego las sombras y por último la resolución, de a 0.25x. Si sobra rendimiento
// durante varios segundos, recupera el último escalón.
function crearCalidad(renderer, post, indicador) {
  const tope = Math.min(Math.max(devicePixelRatio, 1.5), 2)
  const piso = Math.max(1, Math.min(devicePixelRatio, 2) * 0.75)
  let escala = tope, frames = 0, acumulado = 0, holgura = 0, lentos = 0, nivel = 0, calentando = 2.5 // los primeros cuadros compilan shaders: no cuentan
  const fijarEscala = (e) => { escala = e; renderer.setPixelRatio(e); post.setSize(innerWidth, innerHeight) }
  const escalones = [
    { bajar: () => post.bloom(false), subir: () => post.bloom(true) },
    { bajar: () => { renderer.shadowMap.enabled = false }, subir: () => { renderer.shadowMap.enabled = true } },
  ]
  for (let e = tope - 0.25; e >= piso - 1e-6; e -= 0.25) { const antes = e + 0.25; escalones.push({ bajar: () => fijarEscala(e), subir: () => fijarEscala(antes) }) }
  renderer.setPixelRatio(escala)
  const mostrar = (fps) => {
    const apagado = [!post.estado.bloom && 'sin bloom', !renderer.shadowMap.enabled && 'sin sombras'].filter(Boolean)
    indicador.textContent = [fps && `${Math.round(fps)} fps`, `${escala.toFixed(2)}x`, ...apagado].filter(Boolean).join(' · ')
  }
  mostrar()
  return (dt) => { // solo se llama en cuadros que sí se dibujaron
    if (calentando > 0) { calentando -= dt; return false }
    frames++; acumulado += dt
    if (acumulado < 1) return false
    const fps = frames / acumulado; frames = 0; acumulado = 0
    let cambio = false
    // Baja solo tras dos segundos lentos seguidos: un tirón suelto (compilar un shader) no cuenta.
    if (fps < 50) { holgura = 0; if (++lentos >= 2 && nivel < escalones.length) { lentos = 0; escalones[nivel++].bajar(); cambio = true } }
    else if ((lentos = 0, fps > 58) && nivel > 0 && ++holgura >= 5) { holgura = 0; escalones[--nivel].subir(); cambio = true }
    mostrar(fps)
    return cambio // true: hay que redibujar (cambió el lienzo o las sombras)
  }
}

function iniciar() {
  const scroll = crearScroll({ reducirMovimiento })
  const landing = crearLanding({ reducirMovimiento })
  const lienzo = document.getElementById('escena')
  // ?sin3d fuerza el respaldo, para probarlo sin desactivar WebGL.
  if (!webglDisponible() || new URLSearchParams(location.search).has('sin3d')) { document.documentElement.classList.add('sin-3d'); document.getElementById('respaldo').hidden = false; return }
  const renderer = crearRenderer(lienzo)
  const escena = new THREE.Scene()
  escena.background = new THREE.Color(COLORES.cielo)
  escena.fog = new THREE.Fog(COLORES.cielo, 60, 150) // horizonte azul pálido, como cielo con calima
  escena.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  escena.environmentIntensity = 0.55
  const sol = luces(escena)
  const objs = construirEscena(escena)
  const camara = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 220)
  const post = crearPost(renderer, escena, camara)
  const calidad = crearCalidad(renderer, post, document.getElementById('calidad'))
  const medirCalidad = new URLSearchParams(location.search).has('fijo') ? () => false : calidad // ?fijo: sin calidad adaptable, para medir
  const etiquetas = crearEtiquetas(document.getElementById('etiquetas'))
  const panel = crearPanel()
  const raton = { x: 0, y: 0 }, ratonSuave = { x: 0, y: 0 }
  let debug = null
  if (new URLSearchParams(location.search).has('debug')) { import('./debug.js').then((m) => { debug = m.crearDebug(renderer) }); Object.assign(window, { __TOMAS: TOMAS, __TOMAS_MOVIL: TOMAS_MOVIL, __renderer: renderer, __post: post }) }
  let sucio = true // obliga a dibujar el siguiente cuadro
  const leerFoco = crearFoco(objs, camara)
  const orbita = crearOrbita()
  addEventListener('pointermove', (ev) => { raton.x = ev.clientX / innerWidth - 0.5; raton.y = ev.clientY / innerHeight - 0.5 })
  // En móvil el texto ocupa la mitad inferior: se abre el lente y se sube la escena.
  const ajustar = () => {
    renderer.setSize(innerWidth, innerHeight, false)
    post.setSize(innerWidth, innerHeight)
    camara.aspect = innerWidth / innerHeight
    const movil = innerWidth < 600
    camara.fov = movil ? 48 : 32
    if (movil) camara.setViewOffset(innerWidth, innerHeight, innerWidth * 0.3, innerHeight * 0.24, innerWidth, innerHeight)
    else camara.clearViewOffset()
    camara.updateProjectionMatrix()
    sucio = true
  }
  addEventListener('resize', ajustar); ajustar()

  const actual = { ...tomaEn(0), ...narrativa(0, scroll) }
  const CLAVES = ['abrir', 'salir', 'recorrido', 'fantasma', 'juntar', 'medidor', 'reparto']
  let previo = performance.now(), reloj = 0, dPrevio = 0, pActual = 0, vel = 0, cabeceo = 0, vCabeceo = 0
  const ambiente = !reducirMovimiento // tráfico, nubes, humo y ruta animada
  // Un solo bucle: el ticker de GSAP mueve Lenis, ScrollTrigger y el render de three.
  gsap.ticker.add(() => {
    const ahora = performance.now()
    const dt = Math.min(0.1, (ahora - previo) / 1000); previo = ahora
    const p = scroll.progreso()
    const meta = { ...tomaEn(p), ...narrativa(p, scroll) }
    // Mientras se ven los tres camiones de "antes", la cámara se abre para que quepan todos.
    const abierta = innerWidth < 600 ? AMPLIA_MOVIL : AMPLIA
    meta.cam = mezclarV(meta.cam, abierta.cam, meta.fantasma); meta.mira = mezclarV(meta.mira, abierta.mira, meta.fantasma)
    const k = reducirMovimiento ? 1 : 1 - Math.exp(-dt * 5)
    // Cuánto falta para llegar a la meta: si es casi nada y no hay ambiente, no se redibuja.
    let falta = Math.abs(p - pActual)
    for (const c of CLAVES) falta += Math.abs(meta[c] - actual[c])
    for (let i = 0; i < 3; i++) falta += Math.abs(meta.cam[i] - actual.cam[i]) + Math.abs(meta.mira[i] - actual.mira[i])
    const empuje = reducirMovimiento ? 0 : 1
    const kr = 1 - Math.exp(-dt * 6)
    falta += Math.abs(raton.x * empuje - ratonSuave.x) + Math.abs(raton.y * empuje - ratonSuave.y) + Math.abs(orbita.yaw) + Math.abs(orbita.pitch)
    if (falta < 0.0008 && !sucio && !ambiente) return
    if (landing.cubierto()) { sucio = true; return } // la landing tapa el 3D: no se dibuja
    reloj += dt

    const escenaCambia = falta > 0.0008
    for (const c of CLAVES) actual[c] = mezclar(actual[c], meta[c], k)
    actual.cam = mezclarV(actual.cam, meta.cam, k); actual.mira = mezclarV(actual.mira, meta.mira, k)
    pActual = mezclar(pActual, p, k)
    ratonSuave.x = mezclar(ratonSuave.x, raton.x * empuje, kr); ratonSuave.y = mezclar(ratonSuave.y, raton.y * empuje, kr)
    const foco = leerFoco()
    const { d, plan, resaltes } = aplicarEscena(objs, actual, pActual, cabeceo, foco)
    // Suspensión: la caja cabecea un poco al arrancar y al frenar (resorte amortiguado sobre la aceleración).
    const v = (d - dPrevio) / Math.max(dt, 1e-3), acel = (v - vel) / Math.max(dt, 1e-3); vel = v; dPrevio = d
    const inclinar = reducirMovimiento ? 0 : limitar(-acel * 0.0035, -0.035, 0.035)
    vCabeceo += ((inclinar - cabeceo) * 90 - vCabeceo * 9) * dt; cabeceo += vCabeceo * dt
    const rapidez = limitar(Math.abs(v) / 8)
    if (ambiente) { objs.animarEntorno(reloj, dt, actual.mira[0]); objs.humo(dt, objs.camion, rapidez) }
    animarRuta(objs.ruta, { avance: d / RUTA.largo, t: ambiente ? reloj : 0, cargado: plan.cargado })
    // Parallax de mouse y órbita del hero (solo cerca del paso 0), alrededor del punto que se mira.
    orbita.paso(dt, pActual < 0.4 && !reducirMovimiento)
    const giro = orbita.yaw + ratonSuave.x * 0.08, alza = orbita.pitch - ratonSuave.y * 0.04
    _v.set(actual.cam[0] - actual.mira[0], actual.cam[1] - actual.mira[1], actual.cam[2] - actual.mira[2])
    _v.applyAxisAngle(EJE_Y, giro)
    _v.y += alza * Math.hypot(_v.x, _v.z)
    camara.position.set(actual.mira[0] + _v.x + ratonSuave.x * 0.6, actual.mira[1] + _v.y, actual.mira[2] + _v.z)
    camara.lookAt(...actual.mira)
    // La niebla se aleja con la cámara: en la toma aérea no debe tapar la ruta.
    const dist = camara.position.distanceTo(_t.set(...actual.mira))
    escena.fog.near = Math.max(60, dist * 0.95); escena.fog.far = Math.max(150, dist * 2.4)
    // El sol y su sombra acompañan a lo que se está mirando.
    sol.position.set(actual.mira[0] - 8, 30, actual.mira[2] + 18); sol.target.position.set(actual.mira[0] + 4, 0, actual.mira[2])
    if (escenaCambia || sucio) renderer.shadowMap.needsUpdate = true
    debug?.antes()
    post.render(dt)
    debug?.despues()
    moverEtiquetas(etiquetas, objs, actual, pActual, camara)
    panel(actual, plan, resaltes)
    sucio = medirCalidad(dt)
  })
}

iniciar()
