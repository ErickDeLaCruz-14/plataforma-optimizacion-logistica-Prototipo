// Narrativa de scroll: Lenis (scroll suave) + GSAP ScrollTrigger en un solo bucle (gsap.ticker).
// Cada sección es alta y su panel queda fijo (sticky): entra, se queda quieto (la "pausa") y sale.
// progreso() devuelve 0..4: entero durante la pausa de cada paso, fraccionario en las transiciones.
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

gsap.registerPlugin(ScrollTrigger, SplitText)

const PASOS = ['Inicio', 'Tres empresas', 'Ocupación', 'Reparto', 'Salida']

export function crearScroll({ reducirMovimiento }) {
  const secciones = [...document.querySelectorAll('[data-paso]')]
  let mesetas = [] // [inicio, fin] en px de scroll donde la cámara está quieta en su toma

  // Pausa de cada paso: desde que su panel se fija hasta poco antes de soltarse.
  const medir = () => {
    const vh = innerHeight
    mesetas = secciones.map((s, i) => {
      const top = s.offsetTop, alto = s.offsetHeight
      const a = i === 0 ? 0 : top + vh * 0.05
      const b = i === secciones.length - 1 ? Infinity : top + alto - vh * 1.35
      return [a, Math.max(a, b)]
    })
  }
  medir()
  addEventListener('resize', medir)

  const progreso = () => {
    const y = scrollY
    for (let i = 0; i < mesetas.length; i++) {
      const [a, b] = mesetas[i]
      if (y <= b) return i === 0 || y >= a ? i : i - 1 + (y - mesetas[i - 1][1]) / (a - mesetas[i - 1][1])
    }
    return mesetas.length - 1
  }

  // Avance 0..1 dentro de la pausa del paso i (para lo que ocurre mientras la cámara está quieta).
  const avance = (i) => {
    const [a, b] = mesetas[i]
    return b > a ? Math.min(1, Math.max(0, (scrollY - a) / (b - a))) : scrollY >= a ? 1 : 0
  }

  // Lenis + ScrollTrigger en el mismo reloj de GSAP. Sin Lenis si el usuario pidió menos movimiento.
  let lenis = null
  if (!reducirMovimiento) {
    lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 })
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add((t) => lenis.raf(t * 1000))
    gsap.ticker.lagSmoothing(0)
  }
  const irA = (i) => {
    const y = i === 0 ? 0 : (mesetas[i][0] + Math.min(mesetas[i][1], mesetas[i][0] + innerHeight * 0.3)) / 2
    if (lenis) lenis.scrollTo(y, { duration: 1.4 })
    else scrollTo(0, y)
  }

  indicador(irA, progreso)
  if (!reducirMovimiento) {
    animarPaneles(secciones)
    snap(lenis, () => mesetas)
  }
  return { progreso, avance, irA, lenis }
}

// Indicador de los 5 pasos: botones reales (teclado y lector de pantalla) que llevan a cada paso.
function indicador(irA, progreso) {
  const nav = document.createElement('nav')
  nav.className = 'pasos'
  nav.setAttribute('aria-label', 'Pasos de la historia')
  const botones = PASOS.map((nombre, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.setAttribute('aria-label', `Paso ${i + 1}: ${nombre}`)
    b.innerHTML = `<span class="pasos__num">${i + 1}</span><span class="pasos__nombre">${nombre}</span>`
    b.addEventListener('click', () => irA(i))
    nav.appendChild(b)
    return b
  })
  document.body.appendChild(nav)
  let actual = -1
  gsap.ticker.add(() => {
    const i = Math.round(progreso())
    if (i === actual) return
    if (actual >= 0) botones[actual].removeAttribute('aria-current')
    botones[i].setAttribute('aria-current', 'step')
    actual = i
  })
}

// Entrada y salida de cada panel atadas al scroll (scrub); el título entra por líneas una sola vez.
function animarPaneles(secciones) {
  secciones.forEach((s, i) => {
    const panel = s.querySelector('.panel')
    const titulo = panel.querySelector('h1, h2')
    if (i > 0) {
      gsap.fromTo(panel, { autoAlpha: 0, y: 48 }, { autoAlpha: 1, y: 0, ease: 'none', scrollTrigger: { trigger: s, start: 'top 85%', end: 'top 25%', scrub: true } })
      const lineas = SplitText.create(titulo, { type: 'lines', mask: 'lines' })
      gsap.from(lineas.lines, { yPercent: 105, duration: 0.7, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: s, start: 'top 45%', toggleActions: 'play none none reverse' } })
    }
    if (i < secciones.length - 1) {
      gsap.to(panel, { autoAlpha: 0, y: -48, ease: 'none', immediateRender: false, scrollTrigger: { trigger: s, start: 'bottom 95%', end: 'bottom 45%', scrub: true } })
    }
  })
}

// Si el scroll se detiene a mitad de una transición, termina el camino hacia la pausa más cercana.
// No se activa mientras la rueda o el dedo siguen moviéndose, así que nunca le quita el control al usuario.
function snap(lenis, mesetas) {
  let espera = 0, propio = false
  lenis.on('scroll', () => {
    clearTimeout(espera)
    if (propio) return
    espera = setTimeout(() => {
      const y = scrollY, m = mesetas()
      for (let i = 1; i < m.length; i++) {
        const finPrev = m[i - 1][1], ini = m[i][0]
        if (y > finPrev + 2 && y < ini - 2) {
          const destino = y - finPrev < ini - y ? finPrev : ini
          propio = true
          lenis.scrollTo(destino, { duration: 0.9, onComplete: () => { propio = false } })
          return
        }
      }
    }, 220)
  })
}
