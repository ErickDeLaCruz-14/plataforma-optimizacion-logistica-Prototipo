// Entorno alrededor de la acción: avenida con aceras, calle transversal hacia los almacenes,
// edificios, árboles, postes de luz, tráfico y sombras de nubes. Todo lo que se mueve aquí
// es ambiente: no proyecta sombras reales (usa manchas falsas) para no recalcular el mapa de sombras.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Medidas de las calles (metros). El camión va por el carril z = 0 hacia +x.
export const AVENIDA = { x0: -12, x1: 220, z0: -5.4, z1: 1.8 } // carril del camión: -1.8..1.8; contrario: -5.4..-1.8
export const TRANSVERSAL = { x0: -12, x1: -7, z0: -70, z1: 70 }

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra })

function plano(w, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.receiveShadow = true
  return m
}

// Textura de mancha radial (nubes, humo, sombras falsas bajo los carros).
function texturaMancha() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
export const MANCHA = texturaMancha()

// Texturas generadas en canvas (sin imágenes): grano y parches en el asfalto, juntas y grano en la acera.
function texturaCanvas(tam, dibujar) {
  const c = document.createElement('canvas'); c.width = c.height = tam
  dibujar(c.getContext('2d'), tam, mulberry(tam))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}
const TEX_ASFALTO = texturaCanvas(256, (g, n, azar) => {
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, n, n)
  for (let i = 0; i < 4; i++) { // parches de reparación, apenas más oscuros
    g.fillStyle = `rgba(40,44,50,${0.03 + azar() * 0.04})`
    g.beginPath(); g.ellipse(azar() * n, azar() * n, 12 + azar() * 26, 6 + azar() * 12, azar() * 3, 0, Math.PI * 2); g.fill()
  }
  for (let i = 0; i < 5000; i++) { const v = azar() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${0.05 + azar() * 0.09})`; g.fillRect(azar() * n, azar() * n, 1.4, 1.4) }
})
const TEX_ACERA = texturaCanvas(128, (g, n, azar) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n)
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${azar() * 0.06})`; g.fillRect(azar() * n, azar() * n, 1.2, 1.2) }
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 2; g.strokeRect(0, 0, n, n) // junta entre losas
})
// Material con la textura repetida cada `cada` metros sobre un plano de w × d.
const conTextura = (base, tex, w, d, cada, extra) => { const t = tex.clone(); t.repeat.set(w / cada, d / cada); return std(base, { map: t, ...extra }) }

function calles(escena) {
  const { x0, x1, z0, z1 } = AVENIDA
  const asfalto = conTextura('#5f646b', TEX_ASFALTO, x1 - x0, z1 - z0, 9, { roughness: 0.95 })
  const asfaltoT = conTextura('#5f646b', TEX_ASFALTO, TRANSVERSAL.x1 - TRANSVERSAL.x0, TRANSVERSAL.z1 - TRANSVERSAL.z0, 9, { roughness: 0.95 })
  const acera = conTextura('#d3cfc4', TEX_ACERA, x1 - TRANSVERSAL.x1, 2.2, 2.2)
  const aceraT = conTextura('#d3cfc4', TEX_ACERA, 1.8, TRANSVERSAL.z1 - TRANSVERSAL.z0, 1.8)
  const bordillo = std('#e6e2d8', { roughness: 0.8 })
  const pasto = std('#7fa968')
  const largo = x1 - x0, cx = (x0 + x1) / 2
  escena.add(plano(largo, z1 - z0, asfalto, cx, 0.012, (z0 + z1) / 2))
  const t = TRANSVERSAL
  escena.add(plano(t.x1 - t.x0, t.z1 - t.z0, asfaltoT, (t.x0 + t.x1) / 2, 0.011, 0))

  // Aceras con bordillo a ambos lados de la avenida (empiezan donde termina la transversal).
  const ax0 = t.x1, alargo = x1 - ax0, acx = (ax0 + x1) / 2
  for (const [zBorde, signo] of [[z1, 1], [z0, -1]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(alargo, 0.16, 0.22), bordillo)
    b.position.set(acx, 0.08, zBorde + signo * 0.11); b.receiveShadow = true; escena.add(b)
    escena.add(plano(alargo, 2.2, acera, acx, 0.14, zBorde + signo * 1.32))
  }
  // Franja verde del lado de la cámara: baja, para no tapar el camión.
  escena.add(plano(alargo, 3, pasto, acx, 0.02, z1 + 3.9))
  // Aceras de la transversal (lado oeste, donde están los almacenes).
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, t.z1 - t.z0), bordillo)
  b2.position.set(t.x0 - 0.11, 0.08, 0); escena.add(b2)
  escena.add(plano(1.8, t.z1 - t.z0, aceraT, t.x0 - 1.12, 0.14, 0))

  // Marcas viales: línea central discontinua, bordes continuos, paso de cebra y flecha de giro.
  const blanca = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const amarilla = new THREE.MeshBasicMaterial({ color: '#f0b429' })
  const n = Math.floor(alargo / 4)
  const guion = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 0.14), amarilla, n)
  const m = new THREE.Matrix4().makeRotationX(-Math.PI / 2)
  for (let i = 0; i < n; i++) { m.setPosition(ax0 + 2 + i * 4, 0.02, -1.8); guion.setMatrixAt(i, m) }
  escena.add(guion)
  for (const z of [z1 - 0.25, z0 + 0.25]) escena.add(plano(alargo, 0.12, blanca, acx, 0.02, z))
  const cebra = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.2, 0.45), blanca, 8)
  for (let i = 0; i < 8; i++) { m.setPosition(-5.6, 0.021, z0 + 0.6 + i * 0.85); cebra.setMatrixAt(i, m) }
  escena.add(cebra)
  const nt = Math.floor((t.z1 - t.z0) / 4)
  const guionT = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 2), amarilla, nt)
  let k = 0
  for (let i = 0; i < nt; i++) { const z = t.z0 + 2 + i * 4; if (z > z0 - 1 && z < z1 + 1) continue; m.setPosition(-9.5, 0.02, z); guionT.setMatrixAt(k++, m) }
  guionT.count = k
  escena.add(guionT)
}

// Postes de luz en la acera del fondo (no tapan el camión desde la cámara).
function postes(escena) {
  const xs = []; for (let x = -2; x < 200; x += 14) xs.push(x)
  const metal = std('#6f757d', { metalness: 0.6, roughness: 0.4 })
  const poste = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 5.6, 10), metal, xs.length)
  const brazo = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.08, 1.6), metal, xs.length)
  const lampara = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.12, 0.28), new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#fff1c4', emissiveIntensity: 0.6 }), xs.length)
  const m = new THREE.Matrix4()
  xs.forEach((x, i) => {
    m.makeTranslation(x, 2.8, AVENIDA.z0 - 1.5); poste.setMatrixAt(i, m)
    m.makeTranslation(x, 5.5, AVENIDA.z0 - 0.75); brazo.setMatrixAt(i, m)
    m.makeTranslation(x, 5.44, AVENIDA.z0 - 0.05); lampara.setMatrixAt(i, m)
  })
  for (const p of [poste, brazo]) { p.castShadow = true; escena.add(p) }
  escena.add(lampara)
}

// Fila de edificios bajos detrás de la avenida y algunos al oeste de los almacenes.
function edificios(escena) {
  const lista = []
  let x = 6 // desde aquí: la esquina con la transversal queda libre para ver la ruta desde arriba
  const azar = mulberry(7)
  while (x < 200) {
    const w = 5 + azar() * 6, d = 6 + azar() * 6, h = 3 + azar() * 7
    lista.push([x + w / 2, h, AVENIDA.z0 - 4.6 - d / 2, w, d])
    x += w + 1.5 + azar() * 3
  }
  for (let z = -40; z < 40; z += 9) {
    if (Math.abs(z) < 14) continue
    const w = 6 + azar() * 4, h = 3 + azar() * 5
    lista.push([-30 - azar() * 6, h, z, w, 7])
  }
  const geo = new RoundedBoxGeometry(1, 1, 1, 1, 0.02)
  // Fachadas en tonos caribeños reales (crema, durazno, terracota, azul y verde claros) y techos de concreto o zinc.
  const FACHADAS = ['#efe3c8', '#f2c4a0', '#d98c6a', '#a9c8d8', '#b8d8c0', '#f4f1ea', '#e8d39a', '#c9b8d6', '#d7d2c8']
  const TECHOS = ['#8f949b', '#a7a39b', '#b5562f', '#7d8288']
  const muros = new THREE.InstancedMesh(geo, std('#ffffff', { roughness: 0.8 }), lista.length)
  const techos = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#ffffff'), lista.length)
  const ventanas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#5f84a3', { roughness: 0.15, metalness: 0.4 }), lista.length)
  const col = new THREE.Color()
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3()
  lista.forEach(([cx, h, cz, w, d], i) => {
    m.compose(p.set(cx, h / 2, cz), q, s.set(w, h, d)); muros.setMatrixAt(i, m)
    m.compose(p.set(cx, h + 0.08, cz), q, s.set(w + 0.2, 0.16, d + 0.2)); techos.setMatrixAt(i, m)
    // Banda de ventanas en la fachada que mira a la calle (o al este, para los del oeste).
    const fachadaSur = cz < -5
    if (fachadaSur) m.compose(p.set(cx, h * 0.62, cz + d / 2 + 0.02), q, s.set(w * 0.8, Math.min(1.1, h * 0.18), 0.04))
    else m.compose(p.set(cx + w / 2 + 0.02, h * 0.62, cz), q, s.set(0.04, Math.min(1.1, h * 0.18), d * 0.8))
    ventanas.setMatrixAt(i, m)
    muros.setColorAt(i, col.set(FACHADAS[Math.floor(azar() * FACHADAS.length)]))
    techos.setColorAt(i, col.set(TECHOS[Math.floor(azar() * TECHOS.length)]))
  })
  for (const o of [muros, techos]) { o.castShadow = true; o.receiveShadow = true; escena.add(o) }
  escena.add(ventanas)
}

// Árboles bajos de copa facetada, en tonos verdes apagados para no competir con la carga.
function arboles(escena) {
  const azar = mulberry(21)
  const puntos = []
  for (let x = 2; x < 200; x += 5 + azar() * 5) puntos.push([x, AVENIDA.z0 - 3.3, 0.8 + azar() * 0.5])
  for (let i = 0; i < 26; i++) puntos.push([-27 - azar() * 14, (azar() - 0.5) * 60, 0.9 + azar() * 0.6])
  for (let x = -6; x < 120; x += 3 + azar() * 4) puntos.push([x, AVENIDA.z1 + 3.9 + (azar() - 0.5) * 1.2, 0.28 + azar() * 0.14]) // arbustos bajos
  const copa = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), std('#ffffff', { flatShading: true, roughness: 0.85 }), puntos.length)
  const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 1, 6), std('#6b4f3a'), puntos.length)
  const VERDES = ['#4f8a43', '#5f9a4e', '#6fae5c', '#3f7a3a', '#7bb062']
  const col = new THREE.Color()
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler()
  puntos.forEach(([x, z, r], i) => {
    const arbusto = r < 0.7
    const alto = arbusto ? 0.1 : 1.4 + r
    q.setFromEuler(e.set(0, azar() * 3, 0))
    m.compose(p.set(x, alto + r * 0.8, z), q, s.set(r * 1.1, r * (arbusto ? 0.8 : 1.25), r * 1.1)); copa.setMatrixAt(i, m)
    m.compose(p.set(x, alto / 2, z), q, s.set(1, alto, 1)); tronco.setMatrixAt(i, m)
    copa.setColorAt(i, col.set(VERDES[Math.floor(azar() * VERDES.length)]))
  })
  copa.castShadow = true; tronco.castShadow = true
  escena.add(copa, tronco)
}

// Palmas: tronco curvo y penacho de hojas caídas, instanciadas (dos draw calls para todas).
function palmas(escena) {
  const puntos = []
  for (let x = 18; x < 130; x += 11) puntos.push([x, AVENIDA.z1 + 4.6]) // franja verde del lado de la cámara (lejos del camión estacionado: no lo tapan)
  for (const z of [-31, -22, -9]) puntos.push([-6.2, z]) // lado este de la transversal (no cerca del inicio: taparían el hero)
  puntos.push([-15.5, -60.5], [-21, -52], [-14, -43])                          // junto al colmado y la entrada
  const azar = mulberry(44)
  const tronco = new THREE.CylinderGeometry(0.11, 0.17, 1, 7, 6, true)
  tronco.translate(0, 0.5, 0)
  const pos = tronco.attributes.position
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setX(i, pos.getX(i) + y * y * 0.55) } // curva suave hacia +x
  tronco.computeVertexNormals()
  const hoja = new THREE.ConeGeometry(0.32, 2.3, 4, 1)
  hoja.scale(1, 1, 0.18); hoja.translate(0, 1.15, 0); hoja.rotateZ(-1.9) // hoja que sale del penacho y cae
  const hojas = []
  for (let k = 0; k < 8; k++) { const h = hoja.clone(); h.rotateY((k / 8) * Math.PI * 2 + (k % 2) * 0.2); hojas.push(h) }
  const penacho = mergeGeometries(hojas)
  const troncos = new THREE.InstancedMesh(tronco, std('#8a7458', { roughness: 0.9 }), puntos.length)
  const copas = new THREE.InstancedMesh(penacho, std('#5d9a4c', { flatShading: true, roughness: 0.8 }), puntos.length)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler()
  puntos.forEach(([x, z], i) => {
    const alto = 5.2 + azar() * 2.2, giro = azar() * Math.PI * 2
    q.setFromEuler(e.set(0, giro, 0))
    m.compose(p.set(x, 0, z), q, s.set(1, alto, 1)); troncos.setMatrixAt(i, m)
    // La punta del tronco queda 0.55 m hacia su +x local (la escala solo estira en y).
    const tope = new THREE.Vector3(0.55, alto, 0).applyQuaternion(q)
    q.setFromEuler(e.set(0, giro + azar(), 0))
    m.compose(p.set(x + tope.x, tope.y, z + tope.z), q, s.setScalar(0.9 + azar() * 0.3)); copas.setMatrixAt(i, m)
  })
  troncos.castShadow = copas.castShadow = true
  escena.add(troncos, copas)
}

// Colmado de esquina junto al inicio de la ruta: local bajo, toldo a rayas, cajas de refresco y una mesa con sillas.
// Colores genéricos, sin letreros ni marcas.
function colmado(escena) {
  const g = new THREE.Group()
  const add = (geo, mat, x, y, z, sombra = true) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = sombra; o.receiveShadow = true; g.add(o); return o }
  add(new RoundedBoxGeometry(5, 3, 4.4, 1, 0.03), std('#f3d27a', { roughness: 0.85 }), 0, 1.5, 0)
  add(new THREE.BoxGeometry(5.3, 0.16, 4.7), std('#9aa1a8', { roughness: 0.5, metalness: 0.4 }), 0, 3.08, 0)
  add(new THREE.BoxGeometry(0.06, 1.9, 3.2), std('#4a3a2c'), 2.53, 1.05, 0, false) // mostrador abierto a la calle
  // Toldo a rayas rojas y blancas, inclinado hacia la acera.
  const rayas = texturaCanvas(64, (c, n) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#c8323b'; c.fillRect(0, (i * n) / 8, n, n / 8) } })
  rayas.repeat.set(1, 1)
  const toldo = add(new THREE.BoxGeometry(1.5, 0.05, 4.6), std('#ffffff', { map: rayas }), 3.15, 2.55, 0)
  toldo.rotation.z = -0.32
  const caja = new THREE.BoxGeometry(0.45, 0.3, 0.32)
  const rojo = std('#b52a2f'), amarillo = std('#e8b923')
  for (let i = 0; i < 6; i++) add(caja, i % 3 ? rojo : amarillo, 3.0, 0.15 + Math.floor(i / 2) * 0.3, -1.6 + (i % 2) * 0.36)
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16), std('#f4f4f2'), 3.6, 0.72, 1.2)
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), std('#cfd3d8'), 3.6, 0.36, 1.2)
  for (const dz of [-0.6, 0.6]) add(new THREE.BoxGeometry(0.38, 0.45, 0.38), std('#2e6fb5', { roughness: 0.6 }), 3.6, 0.23, 1.2 + dz)
  g.position.set(-17.5, 0, -57.5)
  escena.add(g)
}

// Almacén de cada empresa detrás de su carga, con la franja del color de la empresa.
export function almacenes(escena, empresas, colores) {
  const muro = std('#dcdad3', { roughness: 0.7 })
  const techo = std('#9aa3ab', { roughness: 0.45, metalness: 0.5 })
  const puerta = std('#7e858e', { roughness: 0.5, metalness: 0.4 })
  const lista = []
  for (const e of empresas) {
    const [x, z, giro] = [-19.2, e.paradaZ, Math.PI / 2] // la cortina mira a la calle
    const g = new THREE.Group()
    const cuerpo = new THREE.Mesh(new RoundedBoxGeometry(6, 3.2, 4, 2, 0.04), muro); cuerpo.position.y = 1.6
    const tapa = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.18, 4.3), techo); tapa.position.y = 3.29
    const franja = new THREE.Mesh(new THREE.BoxGeometry(6.02, 0.36, 4.02), std(colores[e.id], { roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0 })); franja.position.y = 2.75
    const cortina = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 0.06), puerta); cortina.position.set(0, 1.05, 2.02)
    for (const o of [cuerpo, tapa, franja, cortina]) { o.castShadow = true; o.receiveShadow = true; g.add(o) }
    g.position.set(x, 0, z); g.rotation.y = giro
    g.traverse((o) => { o.userData.empresa = e.id })
    escena.add(g)
    lista.push({ g, franja: franja.material, empresa: e.id })
  }
  return lista
}

// Vehículos sencillos: carro, guagua (minibús de ruta) y motor. Carrocería, vidrios, ruedas y sombra falsa.
const MEDIDAS = {
  carro: { cuerpo: [2.7, 0.62, 1.32], cabina: [1.45, 0.5, 1.18, -0.15], ruedas: [2.0, 0.42, 1.38], sombra: [3.4, 2] },
  guagua: { cuerpo: [4.6, 1.3, 1.7], cabina: [4.3, 0.5, 1.74, 0.05], ruedas: [3.6, 0.48, 1.76], sombra: [5.4, 2.5] },
}
function vehiculo(color, tipo = 'carro') {
  const g = new THREE.Group()
  const sombra = (w, d, op) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: MANCHA, color: '#000000', transparent: true, opacity: op, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = 0.03; return o }
  if (tipo === 'motor') {
    const llanta = new THREE.TorusGeometry(0.26, 0.07, 6, 14), negro = std('#1b1d21')
    for (const x of [-0.55, 0.55]) { const r = new THREE.Mesh(llanta, negro); r.position.set(x, 0.3, 0); g.add(r) }
    const cuerpo = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.32, 0.3, 1, 0.1), std(color, { roughness: 0.35, metalness: 0.3 })); cuerpo.position.set(0, 0.62, 0)
    const piloto = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.62, 0.36, 1, 0.12), std('#3b4250')); piloto.position.set(-0.12, 1.08, 0)
    const casco = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), std('#e9ecef', { roughness: 0.3 })); casco.position.set(-0.08, 1.5, 0)
    g.add(cuerpo, piloto, casco, sombra(1.8, 0.9, 0.16))
    return g
  }
  const M = MEDIDAS[tipo]
  const cuerpo = new THREE.Mesh(new RoundedBoxGeometry(...M.cuerpo, 2, 0.16), std(color, { roughness: 0.3, metalness: 0.35 }))
  cuerpo.position.y = 0.24 + M.cuerpo[1] / 2
  const cabina = new THREE.Mesh(new RoundedBoxGeometry(M.cabina[0], M.cabina[1], M.cabina[2], 2, 0.14), std('#24303d', { roughness: 0.12, metalness: 0.6 }))
  cabina.position.set(M.cabina[3], cuerpo.position.y + (tipo === 'guagua' ? 0.22 : M.cuerpo[1] / 2 + 0.24), 0)
  const ruedas = new THREE.Mesh(new THREE.BoxGeometry(...M.ruedas), std('#1b1d21'))
  ruedas.position.y = 0.26
  g.add(cuerpo, cabina, ruedas, sombra(...M.sombra, 0.18))
  return g
}

// Recorridos del tráfico: polilíneas que se repiten. Ninguno usa el carril del camión.
const RECORRIDOS = [
  { puntos: [[170, -3.6], [-10.6, -3.6], [-10.6, 70]], vel: 8 },  // avenida en sentido contrario y gira hacia la transversal
  { puntos: [[-8.3, 70], [-8.3, -70]], vel: 7 },                   // transversal hacia el norte
]

function prepararRecorrido(r) {
  const tramos = []; let total = 0
  for (let i = 0; i < r.puntos.length - 1; i++) {
    const [ax, az] = r.puntos[i], [bx, bz] = r.puntos[i + 1]
    const largo = Math.hypot(bx - ax, bz - az)
    tramos.push({ ax, az, bx, bz, largo, desde: total, rumbo: Math.atan2(-(bz - az), bx - ax) }); total += largo
  }
  return { ...r, tramos, total }
}

function trafico(escena) {
  const colores = ['#f5f5f3', '#b3262e', '#2e5c9a', '#9ea4ab', '#e8b923', '#1f2328', '#3f7d4e']
  const rec = RECORRIDOS.map(prepararRecorrido)
  const carros = []
  // [recorrido, fase, tipo]: carros, una guagua y dos motores.
  const reparto = [[0, 0], [0, 0.36, 'guagua'], [0, 0.7], [0, 0.55, 'motor'], [1, 0.1], [1, 0.45], [1, 0.8], [1, 0.27, 'motor']]
  reparto.forEach(([ir, fase, tipo], i) => {
    const g = vehiculo(tipo === 'guagua' ? '#f4f1ea' : colores[i % colores.length], tipo)
    escena.add(g)
    carros.push({ g, r: rec[ir], fase, rumbo: null })
  })
  return (t, dt) => {
    for (const c of carros) {
      const d = ((t * c.r.vel) / c.r.total + c.fase) % 1 * c.r.total
      const tr = c.r.tramos.find((s) => d <= s.desde + s.largo) || c.r.tramos.at(-1)
      const u = (d - tr.desde) / tr.largo
      c.g.position.set(tr.ax + (tr.bx - tr.ax) * u, 0, tr.az + (tr.bz - tr.az) * u)
      // Giro suave en las esquinas; salto directo al reaparecer.
      if (c.rumbo === null || u < 0.001 && tr === c.r.tramos[0]) c.rumbo = tr.rumbo
      let dif = tr.rumbo - c.rumbo; dif = Math.atan2(Math.sin(dif), Math.cos(dif))
      c.rumbo += dif * Math.min(1, dt * 6)
      c.g.rotation.y = c.rumbo
    }
  }
}

// Sombras de nubes que cruzan despacio: le dan vida al piso claro sin distraer.
function nubes(escena) {
  const mat = new THREE.MeshBasicMaterial({ map: MANCHA, color: '#2c3440', transparent: true, opacity: 0.09, depthWrite: false })
  const lista = []
  const azar = mulberry(3)
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)
    m.rotation.x = -Math.PI / 2
    const s = 18 + azar() * 16
    m.scale.set(s * 1.6, s, 1)
    m.position.set(-60 + i * 30 + azar() * 10, 0.2, -20 + azar() * 34)
    m.renderOrder = 1
    escena.add(m); lista.push(m)
  }
  return (t, dt, centroX) => {
    for (const m of lista) {
      m.position.x += dt * 1.6
      if (m.position.x > centroX + 80) m.position.x -= 160
      if (m.position.x < centroX - 80) m.position.x += 160
    }
  }
}

function mulberry(semilla) {
  let a = semilla
  return () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}

export function crearEntorno(escena) {
  calles(escena)
  postes(escena)
  edificios(escena)
  arboles(escena)
  palmas(escena)
  colmado(escena)
  const moverTrafico = trafico(escena)
  const moverNubes = nubes(escena)
  return (t, dt, centroX) => { moverTrafico(t, dt); moverNubes(t, dt, centroX) }
}
