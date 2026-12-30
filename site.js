gsap.registerPlugin(ScrollTrigger)
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)]
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const phone = matchMedia('(max-width: 860px)').matches
const near = (el, fn, margin = '100%') => new IntersectionObserver((e, o) => e.some(x => x.isIntersecting) && (o.disconnect(), fn()), { rootMargin: margin }).observe(el)
const seen = (el, fn, threshold = 0) => new IntersectionObserver(e => fn(e.at(-1).isIntersecting), { threshold }).observe(el)
const load = v => { if (!v.src) v.src = v.dataset.src }
const run = v => { load(v); v.play().catch(() => {}) }

function sequence(canvas, count, draw) {
  const name = canvas.dataset.seq + (phone && canvas.dataset.seq === 'fly' ? '-s' : '')
  const cx = canvas.getContext('2d'), pics = [], order = []
  let want = 0, shown = -1
  if (name === 'fly-s') { canvas.width = 600; canvas.height = 960 }
  for (let step = 16; step >= 1; step /= 2) for (let i = 0; i < count; i += step) if (!order.includes(i)) order.push(i)
  if (!order.includes(count - 1)) order.unshift(count - 1)
  const paint = () => {
    let best = -1
    for (let d = 0; d < count && best < 0; d++) best = pics[want - d] ? want - d : pics[want + d] ? want + d : -1
    if (best < 0 || best === shown) return
    shown = best
    cx.clearRect(0, 0, canvas.width, canvas.height)
    cx.drawImage(pics[best], 0, 0, canvas.width, canvas.height)
  }
  const load = async () => {
    while (order.length) {
      const i = order.shift(), im = new Image()
      im.src = `media/${name}/${String(i).padStart(3, '0')}.webp`
      try { await im.decode(); pics[i] = im; paint() } catch {}
    }
  }
  near(canvas, () => { for (let k = 0; k < 6; k++) load() }, '150%')
  return p => { want = Math.max(0, Math.min(count - 1, Math.round(p * (count - 1)))); paint() }
}

function hero() {
  const canvas = $('#gl'), gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' })
  if (!gl) return
  const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src: phone ? 'media/hero-s.mp4' : 'media/hero.mp4' })
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s }
  const prog = gl.createProgram()
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 v; void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }'))
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, `
    precision highp float; varying vec2 v;
    uniform sampler2D film, word; uniform vec2 size, hand; uniform float push, bolt, rise, lit, f;
    vec2 cover(vec2 p, float z) { float s = size.x / size.y; vec2 k = s > f ? vec2(1., f / s) : vec2(s / f, 1.); return (p - vec2(.5, .42)) * k / z + vec2(.5, .42); }
    void main() {
      vec2 p = vec2(v.x, 1. - v.y);
      vec2 q = clamp(cover(p + (hand - .5) * vec2(-.012, -.008), 1.03 + push * .34), .001, .999);
      vec3 c = texture2D(film, vec2(q.x, q.y * .5)).rgb;
      float m = smoothstep(.35, .75, texture2D(film, vec2(q.x, .5 + clamp(q.y, .002, .998) * .5)).r);
      vec2 a = vec2(size.x / size.y, 1.);
      float torch = exp(-dot((p - hand) * a, (p - hand) * a) * 9.) * lit;
      vec2 w = (p - vec2(.5, .3)) / (1. + push * .10) + vec2(.5, .3) + (hand - .5) * vec2(.010, .006);
      w.y += push * .10 - (1. - rise) * .30;
      float t = texture2D(word, clamp(w, 0., 1.)).r * step(0., w.y) * step(w.y, 1.) * rise;
      float fog = dot(c, vec3(.3, .6, .1));
      vec3 back = c * (1. + torch * .7 + bolt * 1.5);
      vec3 ink = vec3(.93, .13, .09) * (.80 + fog * .55 + torch * .35 + bolt * .25);
      back = mix(back, mix(ink, back, smoothstep(.30, .62, p.y) * .30), t);
      vec3 front = c * (1. + torch * 1.5 + bolt * .25);
      vec3 o = mix(back, front, m);
      gl_FragColor = vec4(mix(o, vec3(.043, .039, .051), smoothstep(.55, 1., push)), 1.);
    }`))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const u = n => gl.getUniformLocation(prog, n), loc = Object.fromEntries(['film', 'word', 'size', 'hand', 'push', 'bolt', 'rise', 'lit'].map(n => [n, u(n)]))
  const texture = unit => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x)
  }
  texture(0); texture(1); gl.uniform1i(loc.film, 0); gl.uniform1i(loc.word, 1); gl.uniform1f(u('f'), phone ? .625 : 1.6)
  const title = $('.hero h1'), ink = document.createElement('canvas')
  const fit = () => {
    const r = Math.min(devicePixelRatio, phone ? 2 : 1.5), w = canvas.clientWidth, h = canvas.clientHeight, css = getComputedStyle(title)
    canvas.width = ink.width = Math.round(w * r); canvas.height = ink.height = Math.round(h * r)
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(loc.size, w, h)
    const x = ink.getContext('2d'); x.scale(r, r); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'
    x.fontStretch = 'extra-condensed'; x.font = `900 ${css.fontSize} Archivo`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'
    const top = canvas.getBoundingClientRect().top
    for (const part of title.children) {
      const q = part.getBoundingClientRect(), word = part.textContent.toUpperCase()
      x.save(); x.translate(q.left + q.width / 2, q.top - top + q.height / 2); x.scale(q.width / x.measureText(word).width, 1)
      const m = x.measureText('D'); x.fillText(word, 0, m.actualBoundingBoxAscent / 2); x.restore()
    }
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, ink)
  }
  const s = { push: 0, bolt: 0, rise: 0, lit: 0, x: .5, y: .4 }
  let on = true
  const frame = () => {
    if (!on || video.readyState < 2) return
    gl.activeTexture(gl.TEXTURE0)
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video) } catch { gsap.ticker.remove(frame); document.documentElement.classList.remove('gl'); return }
    gl.uniform2f(loc.hand, s.x, s.y)
    for (const n of ['push', 'bolt', 'rise', 'lit']) gl.uniform1f(loc[n], s[n])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (!frame.live) {
      frame.live = true; document.documentElement.classList.add('gl')
      gsap.to(s, { rise: 1, duration: 1.5, ease: 'expo.out', delay: .1 })
      strike(.5)
    }
  }
  const strike = delay => gsap.timeline({ delay, onComplete: () => strike(gsap.utils.random(6, 12)) }).to(s, { bolt: 1, duration: .05 }).to(s, { bolt: .15, duration: .09 }).to(s, { bolt: .8, duration: .04 }).to(s, { bolt: 0, duration: .7, ease: 'power2.out' })
  const x = gsap.quickTo(s, 'x', { duration: .7, ease: 'power3' }), y = gsap.quickTo(s, 'y', { duration: .7, ease: 'power3' })
  $('.hero').addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; x(e.clientX / innerWidth); y(e.clientY / innerHeight); gsap.to(s, { lit: 1, duration: .6, overwrite: 'auto' }) })
  document.fonts.load('900 100px Archivo').then(() => { fit(); addEventListener('resize', fit); gsap.ticker.add(frame) })
  seen($('.hero'), v => { on = v; v ? video.play().catch(() => {}) : video.pause() })
  gsap.to(s, { push: 1, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom+=1', scrub: .4 } })
  gsap.to('.pitch', { autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '30% top', scrub: true } })
}

const FLY = 121, GUN = 121
const fly = sequence($('[data-seq=fly]'), FLY), guns = sequence($('[data-seq=guns]'), GUN)

if (still) { fly(1); guns(.5) } else {
  hero()
  const f = gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger: '.flight', start: 'top top', end: 'bottom bottom', scrub: .5 } })
  const at = { p: 0 }
  f.to(at, { p: 1, duration: 10, ease: 'none', onUpdate: () => fly(at.p) }, 0)
  const line = (q, a, b) => f.fromTo(q, { opacity: 0, y: 70 }, { opacity: 1, y: 0, duration: .7 }, a).to(q, { opacity: 0, y: -50, duration: .5, ease: 'power2.in' }, b)
  line('.l1', .5, 2.2); line('.l2', 3.5, 5.2); line('.l3', 6.0, 7.7)
  f.fromTo('.l4', { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, duration: .35, ease: 'power4.out' }, 9.2).to({}, { duration: 1.2 }, 10)

  const g = gsap.timeline({ scrollTrigger: { trigger: '.guns', start: 'top top', end: 'bottom bottom', scrub: .4 } }), turn = { p: 0 }
  g.to(turn, { p: 1, duration: 3, ease: 'none', onUpdate: () => guns(turn.p) }, 0)
  ;[0, 1, 2].forEach(i => {
    const e = `.g${i}`
    g.fromTo(e, { autoAlpha: i ? 0 : 1 }, { autoAlpha: 1, duration: .08 }, i)
      .fromTo(`${e} h3`, { xPercent: 5 }, { xPercent: -5, duration: 1, ease: 'none' }, i)
      .fromTo(`${e} p`, { y: i ? 40 : 0 }, { y: 0, duration: .2, ease: 'power2.out' }, i)
    if (i < 2) g.to(e, { autoAlpha: 0, duration: .06 }, i + .94)
  })

  $$('.dead h2, .look h2, .play h2, .inner h2').forEach(h => gsap.from(h, { y: 26, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 88%' } }))
  gsap.from('.frame', { scale: .62, ease: 'none', scrollTrigger: { trigger: '.frame', start: 'top bottom', end: 'top 12%', scrub: true } })
  gsap.fromTo('.yard', { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: '.get', start: 'top bottom', end: 'bottom bottom', scrub: true } })
}

const cast = $$('.z')
const pick = z => cast.forEach(o => { const on = o === z; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); if (!still) on ? run($('video', o)) : $('video', o).pause() })
cast.forEach(z => { z.addEventListener('click', () => pick(z)); z.addEventListener('pointerenter', e => e.pointerType === 'mouse' && pick(z)); z.addEventListener('focus', () => z.matches(':focus-visible') && pick(z)) })
seen($('.cast'), v => { const film = $('.z.on video'); if (!still) v ? run(film) : film.pause() }, .2)

const box = $('.compare'), slide = $('input', box), drag = { x: 50 }
const wipe = () => box.style.setProperty('--x', drag.x + '%')
slide.addEventListener('input', () => { gsap.killTweensOf(drag); drag.x = +slide.value; wipe() })
if (!still) ScrollTrigger.create({ trigger: box, start: 'top 55%', once: true, onEnter: () => gsap.fromTo(drag, { x: 96 }, { x: 50, duration: 1.8, ease: 'expo.inOut', onUpdate: () => { wipe(); slide.value = drag.x } }) })

const film = $('.frame video')
let mine = false
film.addEventListener('pause', () => { if (film.dataset.auto !== '1') mine = true })
near(film, () => { load(film); film.preload = 'metadata' })
if (!still) seen(film, v => { if (mine) return; if (v) { film.dataset.auto = ''; run(film) } else { film.dataset.auto = '1'; film.pause() } }, .45)
