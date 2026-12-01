// La landing después del hero: HTML y CSS, sin 3D. Una entrada distinta por sección (nada de fade-up repetido):
// la línea del proceso se dibuja, los contadores suben, los pines del mapa aparecen en orden y la ruta se traza.
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

const PINES = [ // posiciones en el esquema (no a escala)
  { id: 'a', lugar: 'Haina', x: 92, y: 196, color: '#09535d' },
  { id: 'b', lugar: 'Herrera', x: 168, y: 132, color: '#15bfd5' },
  { id: 'c', lugar: 'Los Alcarrizos', x: 118, y: 74, color: '#5fb8c6' },
]

// Mapa de puntos: una retícula recortada por una costa aproximada (el mar queda al sur).
function costa(x) { return 214 + Math.sin(x / 38) * 9 + (x > 240 ? (x - 240) * 0.08 : 0) }
function dibujarMapa(svg) {
  const ns = 'http://www.w3.org/2000/svg'
  const el = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e }
  const puntos = el('g', { fill: '#c9ced8' })
  for (let y = 14; y < 250; y += 10) for (let x = 10; x < 395; x += 10) {
    if (y < costa(x) && !(x > 300 && y < 40)) puntos.appendChild(el('circle', { cx: x, cy: y, r: 1.8 }))
  }
  svg.appendChild(puntos)
  svg.appendChild(el('text', { x: 300, y: 238, class: 'mapa__mar' })).textContent = 'Mar Caribe'
  const centro = el('g', { class: 'mapa__centro' })
  centro.appendChild(el('circle', { cx: 300, cy: 170, r: 4 }))
  centro.appendChild(el('text', { x: 308, y: 166 })).textContent = 'Santo Domingo'
  svg.appendChild(centro)
  // Ruta que une las tres recogidas en el orden del ejemplo.
  const d = `M ${PINES.map((p) => `${p.x} ${p.y}`).join(' L ')}`
  const ruta = el('path', { d, class: 'mapa__ruta', pathLength: 1 })
  svg.appendChild(ruta)
  const pines = PINES.map((p) => {
    const g = el('g', { class: 'mapa__pin', transform: `translate(${p.x} ${p.y})` })
    g.appendChild(el('circle', { r: 11, fill: p.color, class: 'mapa__onda' }))
    g.appendChild(el('circle', { r: 6, fill: p.color, stroke: '#fff', 'stroke-width': 2 }))
    g.appendChild(el('text', { x: 12, y: -8 })).textContent = p.lugar
    svg.appendChild(g)
    return g
  })
  return { ruta, pines }
}

function formatear(n, miles) { return miles ? Math.round(n).toLocaleString('en-US') : String(Math.round(n)) }

export function crearLanding({ reducirMovimiento }) {
  const landing = document.getElementById('landing')
  const { ruta, pines } = dibujarMapa(document.getElementById('mapa-puntos'))
  // En la landing, el indicador de pasos sobra y el 3D queda tapado: se marca para ocultarlo y pausar el render.
  ScrollTrigger.create({ trigger: landing, start: 'top 60%', onEnter: () => document.body.classList.add('en-landing'), onLeaveBack: () => document.body.classList.remove('en-landing') })
  formularioRastreo()
  if (reducirMovimiento) return { cubierto }

  gsap.from('.proceso__linea span', { scaleX: 0, ease: 'none', scrollTrigger: { trigger: '.proceso', start: 'top 70%', end: 'bottom 70%', scrub: true } })
  gsap.from('.proceso__num', { color: 'rgba(255,255,255,0.15)', stagger: 0.3, ease: 'none', scrollTrigger: { trigger: '.proceso', start: 'top 60%', end: 'bottom 75%', scrub: true } })
  for (const el of document.querySelectorAll('[data-contar]')) {
    const meta = +el.dataset.contar, miles = el.hasAttribute('data-miles'), obj = { v: 0 }
    gsap.to(obj, { v: meta, duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: '.cifras', start: 'top 70%', once: true }, onUpdate: () => { el.textContent = formatear(obj.v, miles) } })
  }
  gsap.set(ruta, { strokeDashoffset: 1 })
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.mapa', start: 'top 65%', once: true } })
  tl.from(pines, { scale: 0, transformOrigin: 'center', duration: 0.45, ease: 'back.out(2)', stagger: 0.25 })
    .to(ruta, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' }, '-=0.2')
  gsap.from('.beneficio', { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'power3.out', stagger: 0.15, scrollTrigger: { trigger: '.beneficios', start: 'top 70%', once: true } })
  return { cubierto }

  // true cuando la landing tapa toda la pantalla: no hace falta dibujar el 3D de atrás.
  function cubierto() { return landing.getBoundingClientRect().top <= 0 }
}

// Rastreo de prototipo: valida el código y explica que el rastreo real vive en la plataforma.
function formularioRastreo() {
  const form = document.getElementById('rastrear'), msg = form.querySelector('.rastreo__msg'), input = form.codigo
  form.addEventListener('submit', (ev) => {
    ev.preventDefault()
    const codigo = input.value.trim()
    input.setAttribute('aria-invalid', String(!codigo))
    msg.textContent = codigo ? `Prototipo: el rastreo del pedido ${codigo} estará disponible al iniciar sesión en la plataforma.` : 'Escribe el código del pedido.'
  })
}
