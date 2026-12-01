// Construye la escena: piso, carretera, camión de la marca, carga de tres empresas y rutas.
// Unidades en metros. El camión mira hacia +x; la cámara lo ve desde +z.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const COLORES = { rojo: '#82031a', a: '#09535d', b: '#15bfd5', c: '#a2ecf6', tinta: '#20242c', fondo: '#f2f2f2' }

// Empresas: origen de la recogida y cantidad de cajas (1 caja ≈ 1 m³; 14 de 24 lugares = 58 %).
export const EMPRESAS = [
  { id: 'a', nombre: 'Empresa A', lugar: 'Haina', kg: '1,200 kg', m3: '4.5 m³', monto: 'RD$ 2,369.83', cajas: 4, origen: [-15, 0, -7] },
  { id: 'b', nombre: 'Empresa B', lugar: 'Herrera', kg: '1,400 kg', m3: '6.0 m³', monto: 'RD$ 2,457.60', cajas: 6, origen: [-17.5, 0, 0.5] },
  { id: 'c', nombre: 'Empresa C', lugar: 'Los Alcarrizos', kg: '1,000 kg', m3: '3.5 m³', monto: 'RD$ 1,316.57', cajas: 4, origen: [-13, 0, 7.5] },
]

const CAJA = 0.94
const CAJA_X = { min: -3.6, max: 2.6 }
const CAJA_Y = { min: 1.0, max: 3.6 }
const CAJA_Z = 1.25

// Standard para casi todo (más barato); Physical solo donde hay laca brillante de verdad (cabina y franja).
function material(color, extra = {}) {
  const { clearcoat = 0, clearcoatRoughness, ...resto } = extra
  if (clearcoat >= 1) return new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat, clearcoatRoughness, ...resto })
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
  const suelo = malla(new THREE.PlaneGeometry(400, 400), material('#ececec', { roughness: 1 }), [0, 0, 0], false)
  suelo.rotation.x = -Math.PI / 2
  escena.add(suelo)
  const via = malla(new THREE.PlaneGeometry(200, 4.6), material('#cfd2d8', { roughness: 0.95 }), [20, 0.01, 0], false)
  via.rotation.x = -Math.PI / 2
  escena.add(via)
  const raya = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 0.12), material('#ffffff', { roughness: 1 }), 60)
  const m = new THREE.Matrix4().makeRotationX(-Math.PI / 2)
  for (let i = 0; i < 60; i++) { m.setPosition(-60 + i * 3.4, 0.02, 0); raya.setMatrixAt(i, m) }
  escena.add(raya)
}

function ruedas(grupo) {
  const llanta = new THREE.CylinderGeometry(0.5, 0.5, 0.34, 32)
  const rin = new THREE.CylinderGeometry(0.26, 0.26, 0.36, 24)
  const negro = material(COLORES.tinta, { roughness: 0.85 })
  const metal = material('#b8bcc4', { metalness: 1, roughness: 0.3 })
  for (const x of [-2.6, -1.5, 3.8]) for (const z of [-1.08, 1.08]) {
    const r = malla(llanta, negro, [x, 0.5, z]); r.rotation.x = Math.PI / 2; grupo.add(r)
    const c = malla(rin, metal, [x, 0.5, z]); c.rotation.x = Math.PI / 2; grupo.add(c)
  }
}

function cabina(grupo) {
  const rojo = material(COLORES.rojo, { roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, metalness: 0.15 })
  grupo.add(malla(new RoundedBoxGeometry(2.0, 2.4, 2.4, 4, 0.22), rojo, [3.75, 2.1, 0]))
  const vidrio = material('#1d2430', { metalness: 0.9, roughness: 0.06 })
  grupo.add(malla(new RoundedBoxGeometry(0.08, 0.95, 2.1, 2, 0.03), vidrio, [4.76, 2.65, 0], false))
  for (const z of [-1.21, 1.21]) grupo.add(malla(new RoundedBoxGeometry(1.0, 0.8, 0.04, 2, 0.02), vidrio, [3.95, 2.7, z], false))
  grupo.add(malla(new THREE.BoxGeometry(8.4, 0.38, 2.0), material(COLORES.tinta, { roughness: 0.8 }), [0.55, 0.78, 0]))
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
  return { techo, frente, franja }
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

// Rutas punteadas en el piso desde cada origen hasta la puerta del camión.
function rutas(escena) {
  const lineas = []
  EMPRESAS.forEach((e) => {
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(e.origen[0] + 0.5, 0.03, e.origen[2] + 0.5), new THREE.Vector3(-8, 0.03, e.origen[2] * 0.2), new THREE.Vector3(-4.4, 0.03, 0))
    const n = 26
    const mat = new THREE.MeshBasicMaterial({ color: COLORES[e.id], transparent: true })
    const guiones = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.14), mat, n)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1)
    for (let k = 0; k < n; k++) {
      const p = curva.getPointAt((k + 0.5) / n), t = curva.getTangentAt((k + 0.5) / n)
      q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.atan2(-t.z, t.x)))
      m.compose(p, q, s); guiones.setMatrixAt(k, m)
    }
    escena.add(guiones)
    const punto = malla(new THREE.CylinderGeometry(0.9, 0.9, 0.04, 40), new THREE.MeshBasicMaterial({ color: COLORES[e.id], transparent: true, opacity: 0.35 }), [e.origen[0] + 0.5, 0.02, e.origen[2] + 0.5], false)
    escena.add(punto)
    lineas.push({ guiones, punto })
  })
  return lineas
}

export function construirEscena(escena) {
  piso(escena)
  const camion = new THREE.Group()
  ruedas(camion)
  cabina(camion)
  const paredes = cajaCarga(camion)
  escena.add(camion)
  return { camion, paredes, cajas: cajas(escena), rutas: rutas(escena) }
}

export function luces(escena) {
  escena.add(new THREE.HemisphereLight('#ffffff', '#d9dce2', 0.6))
  const sol = new THREE.DirectionalLight('#ffffff', 2.2)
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
