// Construye la escena: piso, carretera, camión de la marca, carga de tres empresas y rutas.
// Unidades en metros. El camión mira hacia +x; la cámara lo ve desde +z.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { crearEntorno, almacenes, MANCHA } from './entorno.js'

export const COLORES = { rojo: '#82031a', a: '#09535d', b: '#15bfd5', c: '#a2ecf6', tinta: '#20242c', fondo: '#f2f2f2', cielo: '#dde8f0' }

// Empresas: origen de la recogida y cantidad de cajas (1 caja ≈ 1 m³; 14 de 24 lugares = 58 %).
export const EMPRESAS = [
  { id: 'a', nombre: 'Empresa A', lugar: 'Haina', kg: '1,200 kg', m3: '4.5 m³', monto: 'RD$ 2,369.83', cajas: 4, origen: [-16, 0, -7] },
  { id: 'b', nombre: 'Empresa B', lugar: 'Herrera', kg: '1,400 kg', m3: '6.0 m³', monto: 'RD$ 2,457.60', cajas: 6, origen: [-18.5, 0, 0.5] },
  { id: 'c', nombre: 'Empresa C', lugar: 'Los Alcarrizos', kg: '1,000 kg', m3: '3.5 m³', monto: 'RD$ 1,316.57', cajas: 4, origen: [-15.5, 0, 7.5] },
]

const CAJA = 0.94
const CAJA_X = { min: -3.6, max: 2.6 }
const CAJA_Y = { min: 1.0, max: 3.6 }
const CAJA_Z = 1.25

// Standard para casi todo (más barato); Physical solo donde hay laca brillante de verdad (cabina y franja).
function material(color, extra = {}) {
  const { clearcoat = 0, clearcoatRoughness, ...resto } = extra
  if (clearcoat >= 1) return new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat, clearcoatRoughness: clearcoatRoughness ?? 0.1, ...resto })
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...resto })
}

function malla(geo, mat, pos, sombra = true) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(...pos)
  m.castShadow = sombra
  m.receiveShadow = true
  return m
}

function piso(escena) {
  const suelo = malla(new THREE.PlaneGeometry(500, 500), material('#b9c99a', { roughness: 1 }), [60, 0, 0], false)
  suelo.rotation.x = -Math.PI / 2
  escena.add(suelo)
}

// Ruedas como grupos (llanta, rin, maza y birlos) para poder girarlas cuando el camión avanza.
function ruedas(grupo) {
  const llanta = new THREE.CylinderGeometry(0.5, 0.5, 0.34, 32)
  const flanco = new THREE.TorusGeometry(0.36, 0.05, 8, 32)
  const rin = new THREE.CylinderGeometry(0.27, 0.27, 0.36, 16)
  const maza = new THREE.CylinderGeometry(0.1, 0.1, 0.4, 12)
  const birlo = new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6)
  const negro = material(COLORES.tinta, { roughness: 0.85 })
  const metal = material('#c3c7ce', { metalness: 1, roughness: 0.28 })
  const lista = []
  for (const x of [-2.6, -1.5, 3.8]) for (const z of [-1.08, 1.08]) {
    const r = new THREE.Group()
    r.add(malla(llanta, negro, [0, 0, 0]))
    const f = malla(flanco, negro, [0, Math.sign(z) * 0.17, 0], false); f.rotation.x = Math.PI / 2; r.add(f)
    r.add(malla(rin, metal, [0, 0, 0], false))
    r.add(malla(maza, negro, [0, 0, 0], false))
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; r.add(malla(birlo, metal, [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17], false)) }
    r.position.set(x, 0.5, z); r.rotation.x = Math.PI / 2
    grupo.add(r); lista.push(r)
  }
  return lista
}

function cabina(grupo) {
  const rojo = material(COLORES.rojo, { roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, metalness: 0.15 })
  const vidrio = material('#1d2430', { metalness: 0.9, roughness: 0.06 })
  const oscuro = material(COLORES.tinta, { roughness: 0.8 })
  const cromo = material('#d5d8dd', { metalness: 1, roughness: 0.18 })
  const add = (geo, mat, pos, sombra = true) => { const m = malla(geo, mat, pos, sombra); grupo.add(m); return m }

  add(new RoundedBoxGeometry(2.0, 2.4, 2.4, 4, 0.22), rojo, [3.75, 2.1, 0])
  // Deflector de aire sobre la cabina: cierra el escalón hasta la caja.
  add(new RoundedBoxGeometry(1.3, 0.42, 2.25, 3, 0.16), rojo, [3.45, 3.42, 0])
  add(new RoundedBoxGeometry(0.08, 0.95, 2.1, 2, 0.03), vidrio, [4.76, 2.65, 0], false)
  for (const z of [-1.21, 1.21]) {
    add(new RoundedBoxGeometry(1.0, 0.8, 0.04, 2, 0.02), vidrio, [3.95, 2.7, z], false)
    add(new THREE.BoxGeometry(0.02, 1.7, 0.02), oscuro, [3.3, 1.85, z * 1.005], false)          // junta de la puerta
    add(new RoundedBoxGeometry(0.26, 0.06, 0.05, 1, 0.02), cromo, [3.55, 2.15, z * 1.02], false) // manija
    add(new THREE.BoxGeometry(0.5, 0.08, 0.3), oscuro, [3.75, 0.92, z * 1.04])                  // escalón
    // Espejo retrovisor con su brazo.
    add(new THREE.BoxGeometry(0.05, 0.05, 0.32), cromo, [4.55, 2.85, z * 1.12], false)
    add(new RoundedBoxGeometry(0.1, 0.45, 0.2, 1, 0.03), oscuro, [4.55, 2.75, z * 1.27])
    // Guardafango sobre la rueda delantera.
    const g = add(new THREE.CylinderGeometry(0.64, 0.64, 0.4, 24, 1, true, Math.PI / 2, Math.PI), oscuro, [3.8, 0.55, z * 0.98], false)
    g.rotation.x = Math.PI / 2; g.material = material(COLORES.tinta, { roughness: 0.7, side: THREE.DoubleSide })
  }
  // Frente: parrilla con barras, faros, luces de posición, defensa y placa.
  add(new RoundedBoxGeometry(0.06, 0.62, 1.36, 1, 0.03), oscuro, [4.77, 1.5, 0], false)
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.03, 0.05, 1.3), cromo, [4.81, 1.27 + i * 0.15, 0], false)
  const faro = new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff4d6', emissiveIntensity: 1.2, roughness: 0.2 })
  for (const z of [-0.92, 0.92]) {
    add(new RoundedBoxGeometry(0.06, 0.24, 0.42, 1, 0.04), faro, [4.78, 1.42, z], false)
    add(new RoundedBoxGeometry(0.05, 0.08, 0.2, 1, 0.02), new THREE.MeshStandardMaterial({ color: '#ffb547', emissive: '#ff9f1c', emissiveIntensity: 0.9 }), [4.78, 1.68, z], false)
  }
  add(new RoundedBoxGeometry(0.3, 0.3, 2.46, 2, 0.06), material('#3a3f48', { roughness: 0.6, metalness: 0.3 }), [4.88, 0.92, 0])
  add(new THREE.BoxGeometry(0.03, 0.18, 0.5), material('#ffffff', { roughness: 0.6 }), [5.04, 0.92, 0], false)
  // Chasis, tanque de combustible, tubo de escape y loderas.
  add(new THREE.BoxGeometry(8.4, 0.38, 2.0), oscuro, [0.55, 0.78, 0])
  const tanque = add(new THREE.CylinderGeometry(0.34, 0.34, 1.3, 20), cromo, [1.6, 0.72, 1.0]); tanque.rotation.z = Math.PI / 2
  add(new THREE.CylinderGeometry(0.09, 0.09, 3.0, 12), cromo, [2.82, 2.4, -1.05])
  add(new THREE.CylinderGeometry(0.11, 0.09, 0.3, 12), oscuro, [2.82, 3.95, -1.05], false)
  for (const z of [-1.08, 1.08]) add(new THREE.BoxGeometry(0.04, 0.5, 0.42), oscuro, [-3.25, 0.42, z], false)
}

// Paredes de la caja como piezas sueltas: el techo y la pared del frente se abren para ver la carga.
function cajaCarga(grupo) {
  const blanco = material('#f7f7f5', { roughness: 0.42, clearcoat: 0.35, transparent: true })
  const largo = CAJA_X.max - CAJA_X.min, alto = CAJA_Y.max - CAJA_Y.min, cx = (CAJA_X.max + CAJA_X.min) / 2, cy = (CAJA_Y.max + CAJA_Y.min) / 2
  const pieza = (w, h, d, pos) => { const m = malla(new RoundedBoxGeometry(w, h, d, 2, 0.03), blanco.clone(), pos); grupo.add(m); return m }
  pieza(largo, alto, 0.07, [cx, cy, -CAJA_Z])
  pieza(0.07, alto, 2 * CAJA_Z, [CAJA_X.max, cy, 0])
  pieza(0.07, alto, 2 * CAJA_Z, [CAJA_X.min, cy, 0])
  pieza(largo, 0.08, 2 * CAJA_Z, [cx, CAJA_Y.min, 0])
  const techo = pieza(largo + 0.06, 0.08, 2 * CAJA_Z + 0.06, [cx, CAJA_Y.max, 0])
  const frente = pieza(largo, alto, 0.07, [cx, cy, CAJA_Z])
  const franja = malla(new THREE.BoxGeometry(largo - 0.4, 0.32, 0.02), material(COLORES.rojo, { roughness: 0.35, clearcoat: 1, transparent: true }), [0, -0.55, 0.05], false)
  frente.add(franja)
  // Rótulo de la plataforma en el costado (se dibuja cuando carga la fuente).
  const rotulo = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: texturaRotulo(), transparent: true, depthWrite: false, toneMapped: false }))
  rotulo.position.set(-0.2, 0.35, 0.045)
  rotulo.renderOrder = 2 // después de la pared, y sin escribir profundidad para no abrir huecos en ella
  frente.add(rotulo)
  // Detalles traseros: puertas con bisagras y barras de cierre, calaveras y luces laterales.
  const cromo = material('#c8ccd2', { metalness: 1, roughness: 0.25 })
  const xr = CAJA_X.min - 0.045
  grupo.add(malla(new THREE.BoxGeometry(0.02, alto - 0.1, 0.02), material(COLORES.tinta), [xr - 0.01, cy, 0], false))
  for (const z of [-0.45, 0.45]) grupo.add(malla(new THREE.CylinderGeometry(0.025, 0.025, alto - 0.2, 8), cromo, [xr - 0.03, cy, z], false))
  for (const z of [-1.1, 1.1]) for (const y of [CAJA_Y.min + 0.5, cy, CAJA_Y.max - 0.5]) grupo.add(malla(new THREE.BoxGeometry(0.04, 0.14, 0.12), cromo, [xr - 0.02, y, z], false))
  const roja = new THREE.MeshStandardMaterial({ color: '#d2132f', emissive: '#c00a26', emissiveIntensity: 0.8 })
  for (const z of [-1.0, 1.0]) grupo.add(malla(new RoundedBoxGeometry(0.06, 0.32, 0.18, 1, 0.03), roja, [CAJA_X.min - 0.06, 0.85, z], false))
  const ambar = new THREE.MeshStandardMaterial({ color: '#ffb547', emissive: '#ff9f1c', emissiveIntensity: 0.7 })
  for (const x of [-3.2, -0.5, 2.1]) grupo.add(malla(new THREE.BoxGeometry(0.16, 0.07, 0.03), ambar, [x, 0.98, 1.02], false))
  return { techo, frente, franja, rotulo }
}

function texturaRotulo() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  const dibujar = () => {
    const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 256)
    // Marca: tres puntos que convergen en uno (consolidación).
    g.fillStyle = COLORES.rojo
    for (const [x, y] of [[40, 70], [40, 128], [40, 186]]) { g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill() }
    g.strokeStyle = COLORES.rojo; g.lineWidth = 10; g.lineCap = 'round'
    for (const y of [70, 128, 186]) { g.beginPath(); g.moveTo(56, y); g.quadraticCurveTo(120, y, 150, 128); g.stroke() }
    g.fillStyle = '#f2b705'; g.beginPath(); g.arc(166, 128, 22, 0, Math.PI * 2); g.fill()
    g.fillStyle = COLORES.tinta
    g.font = '600 52px Archivo, system-ui, sans-serif'; g.fillText('Plataforma Digital de', 214, 108)
    g.font = '800 70px Archivo, system-ui, sans-serif'; g.fillText('Optimización Logística', 214, 186)
    t.needsUpdate = true
  }
  dibujar()
  document.fonts?.ready.then(dibujar)
  return t
}

// Lugares dentro de la caja: de la cabina hacia la puerta, abajo y arriba, fondo y frente.
function lugares() {
  const out = []
  for (let col = 0; col < 6; col++) for (let nivel = 0; nivel < 2; nivel++) for (const z of [-0.6, 0.6]) {
    out.push(new THREE.Vector3(2.05 - col * 1.0, CAJA_Y.min + 0.04 + CAJA / 2 + nivel * (CAJA + 0.04), z))
  }
  return out
}

function cajas(escena) {
  const geo = new RoundedBoxGeometry(CAJA, CAJA, CAJA, 3, 0.07)
  const destinos = lugares()
  const lista = []
  let i = 0
  EMPRESAS.forEach((e, ie) => {
    const mat = material(COLORES[e.id], { roughness: 0.55, clearcoat: 0.25 })
    for (let k = 0; k < e.cajas; k++) {
      const m = malla(geo, mat, [0, 0, 0])
      const inicio = new THREE.Vector3(e.origen[0] + (k % 2) * 1.0, CAJA / 2 + Math.floor(k / 4) * CAJA, e.origen[2] + (Math.floor(k / 2) % 2) * 1.0)
      lista.push({ malla: m, empresa: e.id, inicio, destino: destinos[i], retraso: ie * 0.16 + k * 0.025 })
      escena.add(m)
      i++
    }
  })
  return lista
}

// Rutas punteadas en el piso desde cada origen hasta la puerta del camión. Los guiones avanzan
// hacia el camión y un anillo late en cada punto de recogida.
function rutas(escena) {
  const lineas = []
  const anillo = new THREE.RingGeometry(0.85, 1.0, 48)
  EMPRESAS.forEach((e) => {
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(e.origen[0] + 0.5, 0.05, e.origen[2] + 0.5), new THREE.Vector3(-8, 0.05, e.origen[2] * 0.2), new THREE.Vector3(-4.4, 0.05, 0))
    const n = 26
    const mat = new THREE.MeshBasicMaterial({ color: COLORES[e.id], transparent: true, depthWrite: false })
    const guiones = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.14), mat, n)
    escena.add(guiones)
    const punto = malla(new THREE.CylinderGeometry(0.9, 0.9, 0.04, 40), new THREE.MeshBasicMaterial({ color: COLORES[e.id], transparent: true, opacity: 0.35 }), [e.origen[0] + 0.5, 0.06, e.origen[2] + 0.5], false)
    escena.add(punto)
    const ondas = [0, 1].map(() => {
      const o = new THREE.Mesh(anillo, new THREE.MeshBasicMaterial({ color: COLORES[e.id], transparent: true, depthWrite: false, side: THREE.DoubleSide }))
      o.rotation.x = -Math.PI / 2; o.position.set(e.origen[0] + 0.5, 0.07, e.origen[2] + 0.5); escena.add(o); return o
    })
    lineas.push({ guiones, punto, ondas, curva, n })
  })
  return lineas
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler(), _p = new THREE.Vector3(), _t = new THREE.Vector3()
export function animarRutas(lineas, t, visibilidad) {
  for (const r of lineas) {
    if (visibilidad > 0.001) {
      for (let k = 0; k < r.n; k++) {
        const u = ((k + 0.5) / r.n + t * 0.08) % 1
        r.curva.getPointAt(u, _p); r.curva.getTangentAt(u, _t)
        _q.setFromEuler(_e.set(-Math.PI / 2, 0, Math.atan2(-_t.z, _t.x)))
        _m.compose(_p, _q, _s); r.guiones.setMatrixAt(k, _m)
      }
      r.guiones.instanceMatrix.needsUpdate = true
    }
    r.ondas.forEach((o, i) => {
      const f = (t * 0.6 + i * 0.5) % 1
      o.scale.setScalar(1 + f * 1.8)
      o.material.opacity = (1 - f) * 0.5 * visibilidad
      o.visible = visibilidad > 0.001
    })
  }
}

export function construirEscena(escena) {
  piso(escena)
  const animarEntorno = crearEntorno(escena)
  almacenes(escena, EMPRESAS, COLORES)
  const camion = new THREE.Group()
  const llantas = ruedas(camion)
  cabina(camion)
  const paredes = cajaCarga(camion)
  escena.add(camion)
  return { camion, llantas, paredes, cajas: cajas(escena), rutas: rutas(escena), humo: humo(escena), animarEntorno }
}

// Humo suave del escape: el motor está encendido aunque el camión esté parado.
function humo(escena) {
  const mat = new THREE.SpriteMaterial({ map: MANCHA, color: '#9aa0a8', transparent: true, depthWrite: false, opacity: 0 })
  const lista = Array.from({ length: 10 }, (_, i) => { const s = new THREE.Sprite(mat.clone()); escena.add(s); return { s, vida: i / 10 } })
  const salida = new THREE.Vector3()
  return (dt, camion, rapidez) => {
    salida.set(2.82, 4.12, -1.05).add(camion.position)
    for (const h of lista) {
      h.vida += dt * (0.55 + rapidez * 0.8)
      if (h.vida >= 1) { h.vida -= 1; h.dx = (Math.random() - 0.5) * 0.3 }
      const v = h.vida
      h.s.position.set(salida.x - v * (0.6 + rapidez * 3) + (h.dx || 0), salida.y + v * 1.6, salida.z - v * 0.4)
      h.s.scale.setScalar(0.25 + v * 1.1)
      h.s.material.opacity = Math.sin(v * Math.PI) * (0.22 + rapidez * 0.2)
    }
  }
}

export function luces(escena) {
  escena.add(new THREE.HemisphereLight('#eaf2ff', '#a3b08a', 0.7))
  const sol = new THREE.DirectionalLight('#fff3df', 2.4)
  sol.position.set(-8, 30, 18)
  sol.target.position.set(4, 0, 0)
  sol.castShadow = true
  // Mapa de sombras ajustado a la zona de acción y que sigue a la cámara: más nítido y más barato que uno gigante.
  sol.shadow.mapSize.set(2048, 2048)
  Object.assign(sol.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 })
  sol.shadow.bias = -0.0005
  sol.shadow.normalBias = 0.02
  escena.add(sol, sol.target)
  return sol
}
