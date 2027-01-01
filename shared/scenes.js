'use strict'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), span = (p, a, b) => clamp((p - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t
const inOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, out = t => 1 - (1 - t) ** 3
const still = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement
let W = 0, H = 0, wide = true
/** Every page loads this file, and each block below runs only where its scene is. */
const on = id => document.getElementById(id)
/** An unsteady line can lose a picture, so it is asked for again. 'reload' also replaces a failed answer that the browser kept. */
function again({ target: im }) {
  const n = im.tries = (im.tries || 0) + 1
  if (n < 5) setTimeout(() => fetch(im.src, { cache: 'reload' }).catch(() => {}).then(() => { im.src = im.src }), n * 1000)
}
const picture = (src, onload) => Object.assign(new Image, { onload, onerror: again, src })
addEventListener('error', e => { if (e.target.tagName === 'IMG') again(e) }, true)

/** Values held at each stop [p, a, b, ...] and eased between them. */
function track(p, stops) {
  let i = 0; while (i < stops.length - 2 && p > stops[i + 1][0]) i++
  const a = stops[i], b = stops[i + 1], t = inOut(span(p, a[0], b[0]))
  return a.slice(1).map((v, k) => mix(v, b[k + 1], t))
}
function put(el, { x = 0, y = 0, r = 0, s = 1, o = 1 }) {
  el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${r.toFixed(3)}deg) scale(${s.toFixed(4)})`
  el.style.opacity = o.toFixed(3)
}
/** Fades each element in over [a,b] and out over [c,d]; without c and d it stays. */
function beats(els, p, times) {
  els.forEach((el, i) => { const [a, b, c = 98, d = 99] = times[i], up = span(p, a, b), down = span(p, c, d); put(el, { y: (1 - up) * 26 - down * 26, o: up * (1 - down) }) })
}
const space = el => ({ w: el.clientWidth, h: el.clientHeight })
const fit = (b, ratio) => { const w = Math.min(b.w, b.h * ratio); return { w, h: w / ratio, x: (b.w - w) / 2, y: (b.h - w / ratio) / 2 } }
const ratio = (im, fallback) => im.naturalWidth ? im.naturalWidth / im.naturalHeight : fallback
const size = (el, f) => Object.assign(el.style, { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: f.h + 'px' })
const make = (tag, cls, parent, css = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; Object.assign(e.style, css); parent?.append(e); return e }
const rgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join()})`

/* ---------- engine ---------- */
const scenes = []
/** update(p, e, time): p is progress while pinned, e is progress while the scene slides in.
 *  rests: the settled moments, used one by one when the visitor asks for reduced motion. */
function scene(id, { layout, update, rests }) { const el = document.getElementById(id); scenes.push({ id, el, stage: $('.stage', el), layout, update, rests, last: null }) }
const run = s => Math.max(s.len - H, H / 2) // how far a scene scrolls while pinned; the studio's contact form is not pinned
let spot = null // the scene on screen and how far through it the visitor is
function positions() {
  W = root.clientWidth; H = $('.stage').clientHeight
  wide = W / H > 1.05 && (W >= 820 || W >= 560 && H <= 480); root.classList.toggle('narrow', !wide)
  for (const s of scenes) { s.top = s.el.offsetTop; s.len = s.el.offsetHeight }
}
function measure() { positions(); for (const s of scenes) { s.last = null; s.layout?.() } }
/** Scene heights follow the window, so a resize or rotation must put the visitor back where they were. */
function resized() {
  const { s, p } = spot ?? { s: scenes[0], p: 0 }, old = [W, H, seenRatio].join(); seenRatio = devicePixelRatio
  positions(); if (old === [W, H, seenRatio].join()) return
  scrollTo({ top: s.top + p * run(s), behavior: 'instant' }); Y = scrollY; later()
}
let Y = 0, before = 0, seenRatio = devicePixelRatio
function frame(now) {
  const dt = Math.min(64, now - before), goal = scrollY; before = now
  Y = still.matches || Math.abs(goal - Y) > H * 3 ? goal : Y + (goal - Y) * (1 - Math.exp(-dt / 90)); if (Math.abs(goal - Y) < .1) Y = goal
  let here = scenes[0]
  for (const s of scenes) {
    if (s.top <= Y + H * .5) here = s
    if (Y < s.top - H || Y > s.top + s.len) continue
    let p = clamp((Y - s.top) / run(s)), e = clamp((Y - s.top + H) / H)
    if (still.matches) { p = s.rests[Math.min(s.rests.length - 1, Math.floor(p * s.rests.length))]; e = 1; if (s.last === p) continue; s.last = p }
    s.update(p, e, still.matches ? 0 : now)
  }
  spot = { s: here, p: (goal - here.top) / run(here) }; mark(here.id); requestAnimationFrame(frame)
}

/* ---------- cover and contact: moving water ---------- */
/** data-src is the picture. data-line is the horizon, as a part of its height: the water below it ripples, and the clouds above it drift toward the visitor. */
function water(cv) {
  const c = cv.getContext('2d'), im = picture(cv.dataset.src, () => later()), line = +cv.dataset.line || 0; let k = 1
  return {
    layout() { k = Math.min(1.5, devicePixelRatio || 1); cv.width = W * k; cv.height = H * k },
    draw(time, zoom, pan, swell, shade) {
      if (!im.naturalWidth) return false
      const iw = im.naturalWidth, ih = im.naturalHeight, s = Math.max(W / iw, H / ih) * zoom * 1.06, sw = W / s, sh = H / s, sx = (iw - sw) / 2, sy = (ih - sh) * pan, step = 3, rows = Math.ceil(H / step), sea = clamp((line * ih - sy) * s, 0, H - 1)
      c.setTransform(k, 0, 0, k, 0, 0); if (sea) { // two copies of the sky grow out of the horizon half a turn apart, and each is invisible when it starts again
        const turn = time / 24000, sky = (sea + 1) / s, grow = (part, o) => { const z = 1 + part * .2; c.globalAlpha = o; c.drawImage(im, sx + (sw - sw / z) * .4, sy + sky - sky / z, sw / z, sky / z, 0, 0, W, sea + 1) }
        grow(turn % 1, 1); grow((turn + .5) % 1, 1 - Math.abs(2 * ((turn + .5) % 1) - 1)); c.globalAlpha = 1
      }
      for (let i = Math.floor(sea / step); i < rows; i++) {
        const y = i * step, d = clamp((y - sea) / (H - sea)), a = swell * (line ? 9 * d : 1.5 + 7 * d)
        const dx = Math.sin(y * mix(.09, .028, d) - time * .0016) * a + Math.sin(y * .013 + time * .0009) * a * .8, dy = Math.sin(y * .02 - time * .0011) * a * .5
        c.drawImage(im, clamp(sx + dx / s, 0, iw - sw), clamp(sy + (y + dy) / s, 0, ih - step / s), sw, (step + .6) / s, 0, y, W, step + .6)
      }
      if (shade) { c.fillStyle = `rgba(4,6,14,${shade})`; c.fillRect(0, 0, W, H) }
      return true
    }
  }
}
if (on('cover')) {
  const w = water($('#cover .water')), sig = $('.sig'), letters = $$('.word span'), hint = $('#cover .hint'), mid = (letters.length - 1) / 2; let born = 0
  scene('cover', {
    rests: [0], layout: w.layout,
    update(p, e, time) {
      if (w.draw(time, 1 + inOut(p) * .9, mix(.3, .86, p), 1 + p * 2.4, .16) && !born) born = time
      const t = still.matches ? 9 : (time - born) / 1000, from = sig ? 1.2 : .3
      if (sig) { // the signature is written first
        const ink = born || still.matches ? inOut(clamp((t - .3) / 2)) : 0; sig.style.webkitMaskImage = sig.style.maskImage = ink === 1 ? 'none' : `linear-gradient(100deg,#000 ${ink * 112 - 8}%,transparent ${ink * 112}%)`
        put(sig, { y: -p * H * .34, s: 1 + p * .5, o: 1 - span(p, .3, .72) })
      }
      letters.forEach((l, i) => put(l, { x: (i - mid) * p * W * .52 / mid, y: Math.sin(i * 1.7) * p * H * .16, r: (i - mid) * p * 28 / mid, o: span(t, from + i * .07, from + .7 + i * .07) * (1 - span(p, .35, .8)) }))
      hint.style.opacity = span(t, from + 1, from + 1.7) * (1 - span(p, .02, .12))
    }
  })
}
if ($('.thanks')) {
  const w = water($('#contact .water')), thanks = $('.thanks')
  scene('contact', { rests: [1], layout: w.layout, update(p, e, time) { w.draw(time, mix(1.7, 1, inOut(p)), mix(.86, .3, p), mix(2.2, .8, p), .5); put(thanks, { y: (1 - out(e)) * H * .2, o: span(e, .5, .95) }) } })
}
if ($('.reach')) { // the studio's contact form
  const w = water($('.touch .water')), reach = $('.reach'), form = $('form', reach), button = $('button', form), ask = () => { sum = [0, 0].map(() => 1 + Math.floor(Math.random() * 9)); $('b', form).textContent = sum.join(' + ') }
  let sum; ask()
  $('#year').textContent = new Date().getFullYear()
  scene('contact', { rests: [1], layout: w.layout, update(p, e, time) { w.draw(time, mix(1.5, 1, out(e)), mix(.7, .3, out(e)), .8, .42); put(reach, { y: (1 - out(e)) * H * .12, o: span(e, .25, .7) }) } })
  const say = when => { for (const p of $$('[role=status] p', form)) p.hidden = !p.dataset.when.split(' ').includes(when); later() }
  // worker.js sends the letter to the studio. If it can't, the note offers the visitor's own email app, with the letter already in it.
  form.addEventListener('submit', async e => {
    e.preventDefault(); const text = form.message, enc = s => encodeURIComponent(s.replace(/\r?\n/g, '\r\n'))
    text.value = text.value.trim(); if (!form.reportValidity()) return
    const answer = +form.sum.value.normalize('NFKC'), about = $(':checked + span', form)?.textContent, message = text.value
    if (answer !== sum[0] + sum[1]) { say('sum'); form.sum.select(); return }
    $('[role=status] a', form).href = `mailto:debra321@hotmail.com?subject=${enc('Ethos Studio' + (about ? ' – ' + about : ''))}&body=${enc(message)}`
    button.disabled = true; say('wait')
    const r = await fetch('/api/contact', { method: 'POST', body: JSON.stringify({ about, email: form.email.value, message, sum: [...sum, answer] }), signal: AbortSignal.timeout?.(20000) }).catch(() => null)
    button.disabled = false; say(!r ? 'lost' : r.ok ? 'sent' : r.status === 429 ? 'busy' : 'fail')
    if (r?.ok) { if (text.value.trim() === message) text.value = ''; form.sum.value = ''; ask() }
  })
}

/* ---------- about: the opening line, then paint, then pixels ---------- */
if (on('about')) { // the studio's page has the opening line only; Debra's page goes on with the paintings
  const statement = $('.statement'), copy = $$('#about .copy > *'), figs = $$('.wallart figure'), small = document.createElement('canvas'), blocks = [1, 7, 12, 18, 27, 40], more = figs.length > 0
  const arts = figs.map(f => { const cv = $('canvas', f), im = picture(cv.dataset.src, () => { cv.now = 0; later() }); return { cv, im } })
  function paint({ cv, im }, block) {
    if (cv.now === block || !im.naturalWidth || !cv.width) return
    cv.now = block; const c = cv.getContext('2d'), w = cv.width, h = cv.height, r = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / r, sh = h / r, src = [im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh]
    if (block === 1) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(...src, 0, 0, w, h); return }
    small.width = Math.max(2, Math.round(w / block)); small.height = Math.max(2, Math.round(h / block))
    small.getContext('2d').drawImage(...src, 0, 0, small.width, small.height); c.imageSmoothingEnabled = false; c.drawImage(small, 0, 0, w, h)
  }
  function words() { // each word of the opening line lights up on its own
    const text = statement.textContent, cjk = /[\u4e00-\u9fff]/.test(text), parts = cjk ? text.match(/[^，。]+[，。]?/g).flatMap(s => [...s.match(/.{1,2}(?![，。])|.{1,2}[，。]/g), '\n']) : text.split(/(?<= )/)
    statement.textContent = ''; let line = make('span', '', statement)
    parts.forEach((s, i) => { if (s === '\n') { if (i < parts.length - 1) line = make('span', '', statement); return } make('i', /[，。]$/.test(s) ? 'end' : '', line).textContent = s })
  }
  scene('about', {
    rests: more ? [.1, .47, .78, 1] : [1],
    layout() { words(); for (const { cv } of arts) { const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(cv.clientWidth * d); cv.height = Math.round(cv.clientHeight * d); cv.now = 0 } },
    update(p, e) {
      const bits = $$('i', statement), lit = span(e, .45, 1) * .35 + span(p, 0, more ? .1 : .5) * .65
      bits.forEach((b, i) => { b.style.opacity = mix(.14, 1, span(lit * (bits.length + 2) - i, 0, 2)) }); if (!more) return
      put(statement, { y: -span(p, .14, .24) * H * .22, o: 1 - span(p, .14, .22) })
      figs.forEach((f, i) => {
        const come = out(span(p, .19 + i * .025, .34 + i * .025)), step = wide ? (i % 2 ? .06 : -.06) * H : 0, wet = inOut(span(p, .24 + i * .03, .37 + i * .03)), { cv } = arts[i]
        put(f, { y: step + (1 - come) * H * .9 + Math.sin(i * 2.1) * (1 - come) * 60, r: (1 - come) * (i - 1.5) * 9, o: span(p, .18, .21) })
        cv.style.webkitMaskImage = cv.style.maskImage = wet === 1 ? 'none' : `linear-gradient(${115 + i * 25}deg,#000 ${wet * 130 - 30}%,transparent ${wet * 130}%)`
        const deep = span(p, .56 + i * .02, .68 + i * .02) * (1 - span(p, .84 + i * .015, .94 + i * .015)), level = Math.round(deep * (blocks.length - 1))
        paint(arts[i], level ? Math.round(blocks[level] * (cv.width / 260)) : 1)
      })
      beats(copy, p, [[.28, .35, .5, .55], [.58, .65]])
    }
  })
}
if (on('designer')) {
  const words = $('.person > div')
  scene('designer', { rests: [1], update(p, e) { put(words, { y: (1 - out(e)) * H * .2, o: span(e, .4, .9) }) } })
}

/* ---------- home: the way in to the work, five pieces that spread out of one pile ---------- */
if (on('door')) {
  const show = $('.show'), pile = [...show.children]; let a = {}, across = 0, spots = []
  scene('door', {
    rests: [1],
    layout() {
      a = space(show); const u = Math.min(a.h, a.w * (wide ? .45 : 1.55)); across = wide ? Math.min(a.w, u * 2.6) : a.w
      // each spot: middle x and y, tilt, height
      spots = wide ? [[.12, .56, -8, .48], [.87, .56, 8, .45], [.31, .5, -4, .76], [.68, .5, 5, .82], [.5, .48, 0, .94]] : [[.27, .17, -7, .27], [.3, .84, 6, .26], [.76, .74, 5, .48], [.84, .27, 8, .5], [.46, .5, -2, .54]]
      pile.forEach((el, i) => { const [x, y, , part] = spots[i], h = u * part, w = h * ratio(el, 1); size(el, { w, h, x: a.w / 2 + (x - .5) * across - w / 2, y: a.h / 2 + (y - .5) * (wide ? u : a.h) - h / 2 }) })
    },
    update(p, e) {
      const open = inOut(span(p, 0, .55)), rise = (1 - out(span(e, .35, 1))) * a.h * .5
      pile.forEach((el, i) => { const [x, y, tilt] = spots[i]; put(el, { x: (1 - open) * across * (.5 - x), y: (1 - open) * a.h * (.5 - y) + rise, r: tilt * open }) })
    }
  })
}

/* ---------- graphic design: five questions, two that matter most ---------- */
if (on('graphic')) {
  const ws = $$('.ws span'), open = $('.opening'), top = $('#graphic .top'), bottom = $('#graphic .bottom'), hint = $('#graphic .hint'); let dim = [], first = 0, scale = .5
  scene('graphic', {
    rests: [0, .95], layout() { dim = ws.map(s => ({ w: s.offsetWidth, h: s.offsetHeight })); scale = wide ? Math.min(.5, W * .15 / Math.max(...dim.map(d => d.w))) : .5; first = Math.max(H * .32, top.offsetTop + top.offsetHeight + dim[0].h * .25 + 14) },
    update(p, e) {
      put(open, { y: (1 - out(e)) * H * .2 - span(p, .22, .38) * H * .2, o: span(e, .45, .9) * (1 - span(p, .22, .35)) })
      hint.style.opacity = span(e, .8, 1) * (1 - span(p, .02, .11)); put(top, { o: span(p, .38, .48) })
      ws.forEach((s, i) => { const come = out(span(p, .4 + i * .056, .58 + i * .056)), d = dim[i]; put(s, { x: (wide ? W * (.12 + i * .19) : W * .5) - d.w / 2, y: (wide ? H * .52 : mix(first, H * .76, i / 4)) + (1 - come) * H * .5 - d.h / 2, r: (1 - come) * (i - 2) * 14, s: scale, o: come }) })
      put(bottom, { y: (1 - span(p, .8, .9)) * 20, o: span(p, .8, .9) })
    }
  })
}

/* ---------- a row of pictures: scroll down, the row moves sideways ---------- */
function row(id) {
  const tr = $(`#${id} .track`), pics = $$('.pics button', tr), name = $('.hero', tr); let far = 0, at = [], stops = [0], held = null, dragged = false
  const middle = i => clamp((at[i].x + at[i].w / 2 - W / 2) / far), whole = (i, p) => at[i].x >= far * p && at[i].x + at[i].w <= far * p + W // where a picture is in the middle; is all of it on screen there?
  scene(id, {
    rests: stops, layout() { const own = tr.getBoundingClientRect().left; far = Math.max(0, tr.offsetWidth - W); at = pics.map(i => ({ x: i.getBoundingClientRect().left - own, w: i.offsetWidth })); stops = [0]; at.forEach((a, i) => { if (far && !whole(i, stops.at(-1))) stops.push(middle(i)) }); me.rests = stops },
    update(p, e) {
      const x = mix(W * .55 * (1 - out(e)), -far, p); tr.style.transform = `translate3d(${x}px,0,0)`
      if (name) put(name, { o: span(e, .3, .9) * (1 - span(-x, W * .06, name.offsetLeft + name.offsetWidth * .6)) }) // the title leaves with the row and fades
      if (still.matches) { pics.forEach(i => { i.style.transform = 'none' }); return }
      pics.forEach((im, i) => { const c = (at[i].x + at[i].w / 2 + x) / W - .5, long = im.firstChild.className === 'long'; im.style.transform = long ? `translateX(${c * -60}px)` : `translateY(${(Math.max(0, c) ** 2 * H * .5).toFixed(1)}px) rotate(${(clamp(c, -1, 1) * 5).toFixed(2)}deg)` })
    }
  })
  const me = scenes.at(-1)
  pics.forEach((b, i) => b.addEventListener('focus', () => { // with the Tab key, the page moves to the picture that has the focus
    if (!b.matches(':focus-visible') || box.open || box.from === b) return
    requestAnimationFrame(() => { let p = far && middle(i); if (still.matches) p = (Math.max(0, stops.findIndex(s => whole(i, s))) + .5) / stops.length; me.stage.scrollLeft = 0; scrollTo({ top: me.top + p * (me.len - H), behavior: 'instant' }) })
  }))
  // The row also moves sideways: two fingers on a trackpad, a finger on a phone, a mouse that drags, or the arrow keys. It never leaves the row.
  const stage = me.stage, slide = (from, by, glide) => scrollTo({ top: clamp(from + by * (me.len - H) / far, Math.min(from, me.top), Math.max(from, me.top + me.len - H)), behavior: glide && !still.matches ? 'smooth' : 'instant' })
  stage.addEventListener('wheel', e => { if (!far || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); slide(scrollY, e.deltaX * (e.deltaMode ? 30 : 1)) }, { passive: false })
  stage.addEventListener('pointerdown', e => { dragged = false; held = far && !e.button && e.isPrimary ? { x: e.clientX, y: e.clientY, last: e.clientX, time: e.timeStamp, from: scrollY, speed: 0 } : null })
  stage.addEventListener('pointermove', e => {
    if (!held || !e.isPrimary) return
    const by = held.x - e.clientX, up = Math.abs(held.y - e.clientY), ms = e.timeStamp - held.time; if (!dragged && Math.max(Math.abs(by), up) < 6) return
    if (!dragged && Math.abs(by) <= up) { held = null; return } // up or down: the page scrolls as usual
    if (!dragged) { dragged = true; stage.setPointerCapture(e.pointerId); stage.classList.add('held') }
    if (ms > 0) { held.speed = mix(held.speed, (held.last - e.clientX) / ms, .5); held.last = e.clientX; held.time = e.timeStamp }
    slide(held.from, by)
  })
  stage.addEventListener('touchmove', e => { if (held && dragged) e.preventDefault() }, { passive: false }) // not touch-action: with it, Chrome on Android loses the first tap after a few fast swipes
  for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, e => { if (held && dragged && end === 'pointerup' && e.timeStamp - held.time < 80) slide(scrollY, held.speed * 260, true); held = null; stage.classList.remove('held') })
  stage.addEventListener('click', e => { if (dragged && e.detail) { e.preventDefault(); e.stopPropagation() } dragged = false }, true) // a drag that ends on a picture does not open it
  stage.addEventListener('dragstart', e => e.preventDefault())
  addEventListener('keydown', e => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!way || !far || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('select, input, textarea, dialog') || scrollY < me.top - H * .4 || scrollY > me.top + me.len - H * .6) return
    e.preventDefault(); if (!still.matches) return slide(scrollY, way * W * .6, true)
    const n = stops.length, now = Math.min(n - 1, Math.floor(clamp((scrollY - me.top) / (me.len - H)) * n)); scrollTo({ top: me.top + (clamp(now + way, 0, n - 1) + .5) / n * (me.len - H), behavior: 'instant' })
  })
}
if (on('gallery')) row('gallery')

/* ---------- puzzle ---------- */
if (on('puzzle')) {
  const stage = $('#puzzle .stage'), cv = $('#puzzle canvas'), cx = cv.getContext('2d'), [c1, c2, c3] = $$('#puzzle .cap'), hit = $('#puzzle .hit'), img = picture('../design/images/mona-lisa.webp', () => cut()), RATIO = 495 / 698, HOLE = { x: .434, y: .665 }
  let seed = 41; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const isPatch = (r, c) => (r === 9 || r === 10) && c >= 2 && c <= 6 || r === 11 && c >= 3 && c <= 5
  const P = PIECES.map(({ r, c, p }) => {
    const q = p.map(v => v / 9999), xs = q.filter((_, i) => i % 2 === 0), ys = q.filter((_, i) => i % 2), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const o = { q, x0, y0, x1, y1, mx: (x0 + x1) / 2, my: (y0 + y1) / 2, patch: isPatch(r, c), last: r === 10 && c === 4 }
    const a = rnd() * Math.PI * 2, d = mix(.62, 1.12, rnd())
    o.sx = .5 + Math.cos(a) * d * .56; o.sy = .5 + Math.sin(a) * d * .6; o.z = mix(.55, 1.9, rnd() ** 1.6); o.rot = (rnd() - .5) * 3.6; o.ph = rnd() * 6.28; o.bend = (rnd() - .5) * .24
    o.key = Math.hypot((o.mx - HOLE.x) * RATIO, o.my - HOLE.y) + rnd() * .28; return o
  })
  const body = P.filter(o => !o.patch).sort((a, b) => b.key - a.key); body.forEach((o, i) => { o.t0 = .06 + i / (body.length - 1) * .35; o.t1 = o.t0 + .17 })
  const patch = P.filter(o => o.patch && !o.last).sort((a, b) => b.my + b.mx * .4 - a.my - a.mx * .4)
  patch.forEach((o, i) => { const q = i / (patch.length - 1), up = i % 2; o.t0 = .665 + q * .09; o.t1 = o.t0 + .11; o.z = mix(.8, 1.35, rnd()); o.rot = (rnd() - .5) * 2.4; o.wx = mix(.6, .97, (i >> 1) / 5) + (rnd() - .5) * .04; o.wy = up ? mix(.14, .26, rnd()) : mix(.78, .93, rnd()); o.nx = mix(.05, .95, q); o.ny = up ? mix(.93, 1, rnd()) : mix(.9, .97, rnd()) })
  Object.assign(P.find(o => o.last), { t0: .79, t1: .915, z: 3.4, rot: -.7, wx: 1.15, wy: .62, nx: 1.2, ny: .8 })
  let D = 1, ph, pw, ox, oy, cutFor = '', waiting = [], done = false
  const pad = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c }
  function cut() {
    const id = [pw, ph, D].join(); if (!img.naturalWidth || cutFor === id) return
    cutFor = id; const idle = !waiting.length; waiting = P.slice(); if (idle) batch()
  }
  // cut a few pieces at a time, so the rest of the page keeps moving
  function batch() { const t = performance.now(); while (waiting.length && performance.now() - t < 5) cutOne(waiting.pop()); if (waiting.length) setTimeout(batch, 8) }
  function cutOne(o) {
    const w = pw * D, h = ph * D, m = Math.ceil(5 * D), bx = Math.floor(o.x0 * w) - m, by = Math.floor(o.y0 * h) - m, bw = Math.ceil((o.x1 - o.x0) * w) + 2 * m + 1, bh = Math.ceil((o.y1 - o.y0) * h) + 2 * m + 1, path = new Path2D
    for (let i = 0; i < o.q.length; i += 2) path[i ? 'lineTo' : 'moveTo'](o.q[i] * w - bx, o.q[i + 1] * h - by); path.closePath()
    const f = pad(bw, bh), g = f.getContext('2d'); g.imageSmoothingQuality = 'high'; g.lineJoin = 'round'; g.fill(path); g.lineWidth = 1.3; g.stroke(path); g.globalCompositeOperation = 'source-in'; g.drawImage(img, -bx, -by, w, h)
    const l = pad(bw, bh), k = l.getContext('2d'); k.drawImage(f, 0, 0); k.globalCompositeOperation = 'source-atop'; k.lineWidth = 1.5 * D; k.translate(.8 * D, .8 * D); k.strokeStyle = 'rgba(255,238,208,.42)'; k.stroke(path); k.translate(-1.6 * D, -1.6 * D); k.strokeStyle = 'rgba(0,0,0,.5)'; k.stroke(path)
    const sh = pad(bw / 2 + 20 * D, bh / 2 + 20 * D), n = sh.getContext('2d'); n.scale(.5, .5); n.shadowColor = 'rgba(0,0,0,.75)'; n.shadowBlur = 9 * D; n.shadowOffsetX = 4000; n.translate(20 * D - 8000, 20 * D); n.fill(path)
    Object.assign(o, { flat: f, lift: l, shade: sh, bw: bw / D, bh: bh / D, hx: (bx + bw / 2) / D, hy: (by + bh / 2) / D })
  }
  function place(o, p, time) {
    const t = span(p, o.t0, o.t1), e = o.last ? out(t) : inOut(t), drift = 1 - e
    let sx = o.patch ? (wide ? o.wx : o.nx) * W : o.sx * W, sy = o.patch ? (wide ? o.wy : o.ny) * H : o.sy * H - span(p, 0, .45) * o.z * H * .16
    sx += Math.sin(time * .00035 + o.ph) * 9 * o.z * drift; sy += Math.cos(time * .00042 + o.ph * 1.7) * 11 * o.z * drift
    const arc = Math.sin(Math.PI * e) * (o.bend || 0) * Math.min(W, H)
    o.X = mix(sx, ox + o.hx, e) + arc; o.Y = mix(sy, oy + o.hy, e) - arc * .6; o.S = mix(o.z * (wide ? 1 : .8), 1, e); o.R = o.rot * (1 - e) + Math.sin(time * .0003 + o.ph) * .06 * drift; o.L = 1 - span(t, .82, 1)
    o.A = o.last ? span(p, o.t0, o.t0 + .03) : mix(o.patch ? 1 : clamp(.35 + o.z * .45), 1, e)
  }
  function glow(x, y, r, color, a) { if (a <= .002) return; const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(.45, `rgba(${color},${a * .38})`); g.addColorStop(1, `rgba(${color},0)`); cx.fillStyle = g; cx.fillRect(x - r, y - r, 2 * r, 2 * r) }
  scene('puzzle', {
    rests: [0, .63, 1],
    layout() {
      D = Math.min(2, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; done = false
      ph = wide ? Math.min(H - 150, W * .46 / RATIO, 780) : Math.min(H * .56, W * .82 / RATIO); pw = ph * RATIO; ox = (wide ? W * .35 : W / 2) - pw / 2; oy = wide ? 64 + (H - 64 - ph) / 2 : 74; size(hit, { x: ox, y: oy, w: pw, h: ph })
      const s = stage.style, l = ox + pw + W * .065
      if (wide) { s.setProperty('--cx', l + 'px'); s.setProperty('--cw', Math.min(W - l - W * .05, 560) + 'px'); s.setProperty('--cy', '53%') } else { s.setProperty('--cx', '6vw'); s.setProperty('--cw', '88vw'); s.setProperty('--cy', oy + ph + H * .025 + 'px') }
      cut()
    },
    update(p, e, time) {
      if (done && p === 1) return // the finished picture no longer moves, so it is not drawn again while it slides away
      cx.setTransform(D, 0, 0, D, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#15110e'; cx.fillRect(0, 0, W, H)
      const o = (a, b, c, d) => span(p, a, b) * (1 - span(p, c, d))
      put(c1, { y: -span(p, .075, .15) * 24, o: span(e, .5, .95) * (1 - span(p, .075, .15)) }); put(c2, { y: (1 - span(p, .555, .61)) * 18, o: o(.555, .61, .735, .775) }); put(c3, { y: (1 - span(p, .925, .97)) * 18, o: span(p, .925, .97) }); stage.classList.toggle('whole', p > .95)
      if (!cutFor) { if (still.matches) scenes.find(s => s.id === 'puzzle').last = null; return }
      while (waiting.length) cutOne(waiting.pop()); done = p === 1
      const warm = span(p, .905, .96), flash = o(.9, .922, .93, .985)
      glow(ox + pw / 2, oy + ph * .45, ph * .95, '150,104,58', .1 * span(p, .2, .6) + .14 * warm)
      for (const o of P) place(o, p, time)
      for (const o of P.slice().sort((a, b) => (a.L > 0) - (b.L > 0) || a.S - b.S)) {
        if (o.A <= 0) continue; const r = Math.max(o.bw, o.bh) * o.S; if (o.X < -r || o.Y < -r || o.X > W + r || o.Y > H + r) continue
        const c = Math.cos(o.R) * o.S * D, s = Math.sin(o.R) * o.S * D
        if (o.L > 0) { const k = o.L * 7 * o.S; cx.setTransform(c, s, -s, c, (o.X + k * .5) * D, (o.Y + k) * D); cx.globalAlpha = o.A * o.L * .9; cx.drawImage(o.shade, -o.bw / 2 - 20, -o.bh / 2 - 20, o.shade.width * 2 / D, o.shade.height * 2 / D) }
        cx.setTransform(c, s, -s, c, o.X * D, o.Y * D); cx.globalAlpha = o.A; cx.drawImage(o.flat, -o.bw / 2, -o.bh / 2, o.bw, o.bh); if (o.L > 0) { cx.globalAlpha = o.A * o.L; cx.drawImage(o.lift, -o.bw / 2, -o.bh / 2, o.bw, o.bh) }
      }
      cx.setTransform(D, 0, 0, D, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'lighter'; glow(ox + HOLE.x * pw, oy + HOLE.y * ph, ph * mix(.25, .75, span(p, .9, .985)), '240,140,50', .5 * flash)
    }
  })
}

/* ---------- camera over a still image inside a frame ---------- */
function camera(img, f, s, cx, cy) { const tx = clamp(.5 * f.w - cx * f.w * s, f.w - f.w * s, 0), ty = clamp(.5 * f.h - cy * f.h * s, f.h - f.h * s, 0); img.style.transform = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) scale(${s.toFixed(4)})`; return { tx, ty, s } }

/* ---------- Ice-Fire: the fire rises, then the second portrait opens like a door ---------- */
if (on('icefire')) {
  const art = $('.tags'), [one, two] = $$('.frame', art), pic = $('img', one), veil = $('.veil'), [cover, door] = $$('.two > *'), copy = $('#icefire .copy'); let f = {}, alone = {}
  scene('icefire', {
    rests: [.34, 1],
    layout() { const b = space(art), q = ratio(pic, .62), gap = b.w * .04, w = Math.min((b.w - gap) / 2, b.h * q), h = w / q, y = (b.h - h) / 2, x = (b.w - gap) / 2 - w; f = { w, h, y, x, x2: x + w + gap }; size(one, f); size(two, { ...f, x: f.x2 }); alone = { x: (f.x2 - f.x) / 2, s: Math.min(1.25, b.h / h) } },
    update(p, e) {
      const fire = span(p, .02, .26), pair = inOut(span(p, .38, .58)), open = inOut(span(p, .58, .86)), y = (1 - out(e)) * H * .3
      put(one, { x: alone.x * (1 - pair), y, s: mix(alone.s, 1, pair) }); veil.style.background = `linear-gradient(rgba(12,4,5,.86) ${100 - fire * 135}%,transparent ${135 - fire * 135}%)`
      put(two, { x: (1 - pair) * W * .3, o: pair }); cover.style.opacity = open < 1 ? 1 : 0; door.style.transform = `perspective(${f.w * 3}px) rotateY(${-180 * (1 - open)}deg)`
      copy.style.opacity = span(e, .45, .9)
    }
  })
}

/* ---------- one picture to a page: the camera starts close, then shows all of it ---------- */
const moves = { // stops: progress, zoom, and the point of the picture in the middle
  recruit: [[.08, 1.8, .44, .55], [.7, 1, .5, .5]], // the butterfly
  newyear: [[.08, 1.8, .36, .6], [.7, 1, .5, .5]] // the sparkler
}
for (const id in moves) if (on(id)) {
  const art = $(`#${id} .art`), frame = $('.frame', art), pic = $('img', frame), copy = $(`#${id} .copy`), lit = $('canvas', frame) && sparks($('canvas', frame)); let f = {}
  scene(id, {
    rests: [0, 1], layout() { f = fit(space(art), ratio(pic, 1.4)); size(frame, f); lit?.layout() },
    update(p, e, time) { put(frame, { y: (1 - out(e)) * H * .3 }); copy.style.opacity = span(e, .45, .9); const { tx, ty, s } = camera(pic, f, ...track(p, moves[id])); lit?.draw(time, tx + f.w * s * .364, ty + f.h * s * .604, f.h * s * .24) }
  })
}
/** Short lines of light that fly out from one point. */
function sparks(cv) {
  const c = cv.getContext('2d'), pick = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }; let k = 1
  return {
    layout() { k = Math.min(2, devicePixelRatio || 1); cv.width = cv.clientWidth * k; cv.height = cv.clientHeight * k },
    draw(time, x, y, r) {
      c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'lighter'; c.lineWidth = r / 90
      for (let i = 0; i < 40; i++) {
        const t = time * .0015 * (.5 + pick(i)) + pick(i + 60) * 5, q = t % 1, g = pick(i) * 6.283 + Math.floor(t) * 2.1, d = r * (.25 + pick(i + 20) * .75), a = Math.cos(g) * d * q, b = Math.sin(g) * d * q
        c.strokeStyle = `rgba(255,${190 + pick(i) * 60 | 0},${110 + pick(i + 5) * 90 | 0},${(1 - q).toFixed(3)})`; c.beginPath(); c.moveTo(x + a * .6, y + b * .6); c.lineTo(x + a, y + b); c.stroke()
      }
    }
  }
}

if (on('brochure')) { // the brochure unfolds
  const art = $('.leaf'), [front, back] = $$('.leaf img'), copy = $('#brochure .copy'); let f = {}, w = 0
  scene('brochure', {
    rests: [.95], layout() { f = fit(space(art), ratio(front, .521) * 2 + .03); w = f.h * ratio(front, .521); size(front, { ...f, w }); size(back, { ...f, w, x: f.x + f.w - w }) },
    update(p, e) {
      const t = inOut(span(p, .06, .55)), x = (f.w - w) / 2 * (1 - t); put(front, { x, y: (1 - out(e)) * H * .5, r: (1 - out(e)) * 5 })
      back.style.transform = `translate3d(${x}px,0,0) perspective(${f.h * 2.4}px) rotateY(${-180 * (1 - t)}deg)`; copy.style.opacity = span(e, .5, .95)
    }
  })
}

if (on('infographic')) row('infographic')

/* ---------- exhibition: a model that turns into the real booth ---------- */
if (on('exhibition')) {
  const art = $('.space'), booth = $('.booth'), stage = $('#exhibition .stage'), [p2, p1] = $$('#exhibition .photo'), copy = $('#exhibition .copy'), world = make('div', 'world', booth), up = make('div', 'world', world); let fitS = 1, R = {}
  const plane = (w, h, t, cls = '', parent = up, css) => make('div', cls, parent, { width: w + 'px', height: h + 'px', transform: t, ...css })
  const RW = 600, RD = 420, RH = 240, L = -300, B = -210
  plane(RW, RD, `translate3d(${L}px,0,${B}px) rotateX(90deg)`, '', world)
  const back = plane(RW, RH, `translate3d(${L}px,${-RH}px,${B}px)`), side = plane(RD, RH, `translate3d(${-L}px,${-RH}px,${B}px) rotateY(-90deg)`)
  for (let i = 1; i < 6; i++) plane(0, RH, 'translateZ(1px)', '', back, { left: i * 100 + 'px', borderWidth: '0 0 0 1px' })
  for (let i = 1; i < 3; i++) plane(0, RH, 'translateZ(1px)', '', side, { left: i * 140 + 'px', borderWidth: '0 0 0 1px' })
  const posters = Array.from({ length: 6 }, (_, i) => plane(98, 160, '', 'post3', back, { left: i * 99 + 2 + 'px', top: '26px', backgroundPosition: `${i * 20}% 0` }))
  const tables = [[-290, -200, 100, 150, 70], [-120, 100, 190, 84, 66], [170, 70, 118, 130, 66]].map(([x, z, w, d, h]) => { const b = make('div', 'box', up); return [plane(w, d, `translate3d(${x}px,${-h}px,${z}px) rotateX(90deg)`, '', b), plane(w, h, `translate3d(${x}px,${-h}px,${z + d}px)`, '', b), plane(d, h, `translate3d(${x}px,${-h}px,${z}px) rotateY(-90deg)`, '', b), plane(d, h, `translate3d(${x + w}px,${-h}px,${z}px) rotateY(-90deg)`, '', b)] })
  const beams = [plane(RW, 38, `translate3d(${L}px,${-RH}px,210px)`, 'beam'), plane(RD, 38, `translate3d(${L}px,${-RH}px,${B}px) rotateY(-90deg)`, 'beam')]; beams[0].textContent = '萬合生技 欣安診所'
  plane(8, RH, `translate3d(${L - 4}px,${-RH}px,210px)`); plane(8, RH, `translate3d(${L}px,${-RH}px,206px) rotateY(-90deg)`); plane(8, RH, `translate3d(${-L - 4}px,${-RH}px,210px)`)
  const roll = make('img', '', up, { width: '100px', height: '214px', transformOrigin: '0 100%' }), sign = make('img', '', up, { width: '46px', height: '120px', transformOrigin: '50% 100%' }); roll.src = '../design/images/booth-banner.webp'; sign.src = '../design/images/booth-sign.webp'; roll.alt = sign.alt = ''
  scene('exhibition', {
    rests: [0, .27, .73, 1],
    layout() { const r = space(art); fitS = Math.min(r.w / 860, r.h / 520); R = { a: fit(r, ratio(p2, 1.08)) }; size(p2, R.a); const k = fit({ w: r.w * .62, h: r.h * .62 }, ratio(p1, 1.12)); size(p1, { ...k, x: r.w - k.w, y: r.h - k.h }) },
    update(at, e) {
      const p = .37 * span(e, .3, 1) + .63 * at // the walls rise while the section scrolls in, so the menu leads to a standing booth
      const rise = inOut(span(p, .05, .22)), [rx, ry, z] = track(p, [[0, -62, -14, -260], [.08, -62, -14, -260], [.26, -20, 0, 0], [.36, -20, 0, 0], [.6, -7, 40, 120], [.72, -5, 44, 200]])
      booth.style.transform = `scale(${fitS}) translateZ(${z}px)`; world.style.transform = `translateY(${mix(0, 70, rise)}px) rotateX(${rx}deg) rotateY(${ry}deg)`
      up.style.transform = `scaleY(${Math.max(.002, rise)})`; up.style.opacity = span(p, .04, .08)
      const col = inOut(span(p, .56, .68)); beams.forEach(b => { b.style.background = rgb([253, 253, 253], [31, 62, 140], col); b.style.color = `rgba(255,255,255,${col})` })
      posters.forEach((q, i) => { const t = out(span(p, .21 + i * .018, .28 + i * .018)); q.style.transform = `translateZ(${(1 - t) * 220 + 1}px)`; q.style.opacity = t })
      tables.flat().forEach(f => { f.style.background = rgb([253, 253, 253], [142, 30, 48], col) })
      const pull = out(span(p, .36, .44)); roll.style.opacity = pull ? 1 : 0; roll.style.transform = `translate3d(-292px,-214px,196px) rotateY(-40deg) scaleY(${Math.max(.002, pull)})`; const stand = out(span(p, .4, .47)); sign.style.opacity = stand ? 1 : 0; sign.style.transform = `translate3d(84px,-120px,196px) scaleY(${Math.max(.002, stand)})`
      const real = inOut(span(p, .69, .78)); booth.style.opacity = span(e, .3, .8) * (1 - span(p, .68, .735)); stage.style.backgroundColor = rgb([250, 250, 250], [38, 40, 48], real); stage.style.setProperty('--text', rgb([22, 23, 28], [245, 245, 247], real))
      const aside = inOut(span(p, .84, .93)); put(p2, { x: -aside * R.a.x - aside * R.a.w * .12, y: -aside * R.a.h * .1, s: mix(.88, 1, real) * mix(1, .76, aside), o: real }); put(p1, { x: (1 - aside) * W * .4, o: aside })
      copy.style.opacity = span(e, .45, .9)
    }
  })
}

/* ---------- product flyers: the screen takes each flyer's color ---------- */
if (on('products')) {
  row('products')
  const cols = $$('.tilt > div'); scene('wall', { rests: [.5], update(p, e) { const q = (p + e * .4) / 1.4; cols.forEach((c, i) => { c.style.transform = `translate3d(0,${(i % 2 ? 1 : -1) * (q - .55) * H * 1.1}px,0)` }) } })
}

/* ---------- the window with the story of a design: it opens from a picture in a row, a work, or the button under a title ---------- */
const box = $('#more')
if (box) {
  const sheet = $('.sheet', box), roll = $('.roll', box), big = $('img', roll), stories = $$('.words article'), turn = $('.turn'), zoom = $('.zoom'), pics = $$('.pics button'); let now
  const set = a => stories.filter(s => s.dataset.set === a.dataset.set)
  const show = a => {
    now = a; const [pic, w, h] = a.dataset.pic.split(' '), all = set(a), shape = w / h, src = '../design/images/' + pic
    box.className = shape > 2 ? 'flat' : shape > 1.05 ? 'land' : ''; big.src = src; big.width = w; big.height = h; big.alt = a.dataset.say || $(`main img[src="${src}"]`).alt
    stories.forEach(s => s.classList.toggle('on', s === a)); box.setAttribute('aria-label', $('h2', a).textContent)
    zoom.hidden = w < 1000 || shape > 2; big.style.cursor = zoom.hidden ? 'auto' : '' // a small picture would only get blurred
    turn.classList.toggle('alone', all.length < 2); turn.hidden = all.length < 2 && zoom.hidden; $('.count').textContent = `${all.indexOf(a) + 1} / ${all.length}`; roll.scrollTop = 0
  }
  const step = d => { const all = set(now); if (all.length > 1) show(all[(all.indexOf(now) + d + all.length) % all.length]) }
  const open = (a, from) => {
    box.from = from; box.showModal(); show(a); if (still.matches) return
    const f = from.getBoundingClientRect(), to = sheet.getBoundingClientRect() // the window grows out of the picture
    sheet.animate([{ transformOrigin: '0 0', transform: `translate(${f.left - to.left}px,${f.top - to.top}px) scale(${f.width / to.width},${f.height / to.height})`, opacity: 0 }, { opacity: 1, offset: .35 }, { transformOrigin: '0 0', transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' })
  }
  pics.forEach(b => b.addEventListener('click', () => open(stories.find(a => b.firstChild.src.endsWith('/' + a.dataset.pic.split(' ')[0])), b)))
  for (const ask of $$('.ask')) {
    const id = ask.closest('.scene').id, all = stories.filter(a => a.dataset.set === id), part = () => { const s = scenes.find(s => s.id === id); return (scrollY - s.top) / (s.len - H) }
    const current = () => all.filter((a, i) => !i || +a.dataset.at <= part()).at(-1) // the picture on screen now; without data-at, both are there and the first one opens
    ask.addEventListener('click', () => open(current(), ask))
    $$(`#${id} :is(.art, .hit)`).forEach(art => art.addEventListener('click', e => {
      const on = e.target.closest('.frame, .photo, .booth, img, .hit'); if (!on) return
      open(on.dataset.open && +getComputedStyle(on).opacity > .5 ? all.find(a => a.dataset.pic.startsWith(on.dataset.open)) : current(), on.matches('.booth') ? art : on)
    }))
    ask.addEventListener('focus', () => { // with the Tab key, the page moves to where the button can be seen
      if (!ask.matches(':focus-visible') || box.open || box.from === ask) return
      requestAnimationFrame(() => { const s = scenes.find(s => s.id === id), p = part(), last = id === 'puzzle'; if (p > 1 || p < (last ? .97 : 0)) scrollTo({ top: last ? s.top + s.len - H : s.top + 1, behavior: 'instant' }) })
    })
  }
  box.addEventListener('close', () => { box.from = null }) // until then the focus goes back to the picture, and the page must not move
  for (const el of [zoom, big]) el.addEventListener('click', () => { if (zoom.offsetParent) { box.classList.toggle('near'); roll.scrollTop = 0 } })
  $('.back').addEventListener('click', () => step(-1)); $('.next').addEventListener('click', () => step(1))
  box.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && set(now).length > 1) { e.preventDefault(); step(d) } })
}

/* ---------- windows: the close button and a click outside close them (Escape does it by itself) ---------- */
for (const d of $$('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('.close')) d.close() })
$('.take button')?.addEventListener('click', () => $('#card').showModal())

/* ---------- language, navigation, start ---------- */
scenes.sort((a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1)
const slots = $$('[data-t]').map(el => ({ el, k: el.dataset.t, en: el.innerHTML })), menu = $('#menu'), links = $$('#chapters > a, .sub > a'), lang = $('#lang select')
let marked
function mark(id) { // lights up the part of the site the visitor is in
  if (id === marked) return; marked = id
  const to = { about: 0, designer: 0, contact: 2 }[id] ?? (on('graphic') && id !== 'cover' ? 1 : -1)
  links.forEach((a, i) => i === to && a.getAttribute('href')[0] === '#' ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))
}
// Google does not open everywhere, for example in mainland China. The contact form shows a picture of the map until Google answers.
const place = $('.place'); let google = false
function showMap() {
  if (!google) return
  const map = make('iframe'); map.setAttribute('aria-label', 'Google Maps: Hsinchu City'); map.loading = 'lazy'; map.allowFullscreen = true
  map.src = `https://www.google.com/maps?q=Hsinchu+City,+Taiwan&z=11&output=embed&hl=${{ 'zh-Hant': 'zh-TW', 'zh-Hans': 'zh-CN' }[root.lang] || 'en'}`
  place.replaceChildren(map) // a new frame each time, because a new address in the old one would be a step for the Back button
}
if (place) fetch('https://www.google.com/favicon.ico', { mode: 'no-cors' }).then(() => { google = true; showMap() }, () => {})
function setLang(l) {
  const t = TEXT[l] || {}; root.lang = { 'zh-tw': 'zh-Hant', 'zh-cn': 'zh-Hans' }[l] || 'en'
  // Chinese has no spaces, so browsers break a line inside a word. A <wbr> after each word keeps words whole.
  const cut = root.lang !== 'en' && Intl.Segmenter && new Intl.Segmenter(root.lang, { granularity: 'word' }), whole = html => html.replace(/[^<>]+(?![^<]*>)/g, text => text.split(WORDS).flatMap((part, i) => i % 2 ? part : [...cut.segment(part)].map(w => w.segment)).join('<wbr>')).replace(/(?=<em>)|(?<=<\/em>)/g, '<wbr>').replace(/(<wbr>)+(?=(<[^>]*>)*[，。、：！？”」』）])|(?<=[“「『（])<wbr>/g, '').replace(/[^<>]*[“「『（”」』）][^<>]*/g, '<span class="keep">$&</span>') // Safari may leave a quotation mark alone at the end of a line
  for (const s of slots) { const html = t[s.k] ?? s.en; s.el.innerHTML = (cut ? (s.el.matches('.lead, .note, .topic') ? whole(html) : html).replace(/。$/, '<span class="end">。</span>') : html).replaceAll('Ice-Fire', '<span class="keep">Ice-Fire</span>') } // not broken at its hyphen
  $('[data-alt]')?.setAttribute('aria-label', t.alt || 'Poster: the Mona Lisa as a jigsaw puzzle. Her mouth and chin are filled in with orange pieces from a different puzzle.')
  showMap()
  lang.value = l
  measure()
}
lang.addEventListener('change', () => { keep('localStorage', 'chosen', lang.value); setLang(lang.value) })
const toggle = open => menu.setAttribute('aria-expanded', open)
menu.addEventListener('click', () => toggle(menu.getAttribute('aria-expanded') !== 'true'))
document.addEventListener('click', e => { if (!menu.contains(e.target)) toggle(false) })
// On a computer a submenu opens on hover or focus (style.css). A choice or Escape closes it until the pointer or the focus comes back.
const subs = $$('.sub'), shut = s => { if (s.contains(document.activeElement)) s.firstElementChild.focus({ preventScroll: true }); s.classList.add('shut') }
for (const s of subs) { s.addEventListener('click', () => shut(s)); for (const type of ['pointerenter', 'focusin']) s.addEventListener(type, () => s.classList.remove('shut')) }
addEventListener('keydown', e => { if (e.key === 'Escape') { toggle(false); subs.forEach(shut) } })
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false) })
for (const i of $$('main img')) { i.addEventListener('load', () => later()); if (i.complete && !i.naturalWidth) again({ target: i }) }
let timer; function later() { clearTimeout(timer); timer = setTimeout(measure, 120) }
addEventListener('resize', resized); still.addEventListener('change', measure); document.fonts?.ready.then(later)
function keep(store, key, value) { try { return value ? window[store].setItem(key, value) : window[store].getItem(key) } catch { /* private mode */ } }
/** The visitor's own choice comes first, then a browser in Chinese, then the country they are in. */
function pickLang() {
  const l = keep('localStorage', 'chosen'), n = navigator.language.toLowerCase()
  return l === 'en' || TEXT[l] ? l : /^zh-(tw|hk|mo|hant)/.test(n) ? 'zh-tw' : n.startsWith('zh') ? 'zh-cn' : keep('sessionStorage', 'country')
}
setLang(pickLang() || 'en')
// Cloudflare answers this address on every website it serves, and loc is the country of the visitor's connection.
if (!pickLang() && location.protocol !== 'file:') fetch('/cdn-cgi/trace').then(r => r.text()).then(t => {
  const l = { TW: 'zh-tw', HK: 'zh-tw', MO: 'zh-tw', CN: 'zh-cn' }[/^loc=(\w+)$/m.exec(t)?.[1]] || 'en'
  keep('sessionStorage', 'country', l); if (!keep('localStorage', 'chosen') && l !== lang.value) setLang(l)
}).catch(() => {})
addEventListener('pageshow', e => { if (e.persisted) setLang(pickLang() || 'en') }) // the Back button can bring a page back in the old language
// With #about in the address, Safari can go Back to About instead of the place the visitor left, so it is removed on the way out.
addEventListener('click', e => { if (e.target.closest('a[href*=".html"]')) history.replaceState(null, '', location.pathname) })
Y = scrollY; requestAnimationFrame(frame)
