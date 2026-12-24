'use client'
import { useEffect } from 'react'

/* Wheel cursor + the logo "eyes" that follow the pointer.
   Ported from the approved door design; behaviour unchanged, but everything is
   torn down on unmount so React strict mode does not leave two cursors behind. */

const EYE = { tw: { cx: 287.28, cy: 588.15 }, kh: { cx: 335.01, cy: 537.49 } }
const ORBIT = 5.72

export function DoorEffects() {
  useEffect(() => {
    const ac = new AbortController()
    const { signal } = ac
    let alive = true
    const cleanups: Array<() => void> = []

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (window.matchMedia('(pointer:fine)').matches) cleanups.push(startCursor(signal, () => alive))
      if (window.matchMedia('(hover:hover)').matches) startEyes(signal, () => alive)
    }

    return () => {
      alive = false
      ac.abort()
      cleanups.forEach((fn) => fn())
    }
  }, [])

  return null
}

function startCursor(signal: AbortSignal, isAlive: () => boolean) {
  const NSU = 'http://www.w3.org/2000/svg'
  const mk = (n: string, a: Record<string, string | number>) => {
    const e = document.createElementNS(NSU, n)
    for (const k in a) e.setAttribute(k, String(a[k]))
    return e
  }

  const K = 14 / 30
  const R_OUT = 30 * K
  const R_IN = 13.5 * K
  const R_MID = 20.125 * K
  const OFF = 8.25 * K
  const SW = 2.5 * K * 1.15

  const host = document.createElement('div')
  host.id = 'wcur'
  host.setAttribute('aria-hidden', 'true')
  const svg = mk('svg', { viewBox: '-44 -44 88 88' })
  const outer = mk('circle', { class: 'wc-out', cx: 0, cy: 0, r: R_OUT.toFixed(2), 'stroke-width': SW.toFixed(2) })
  const mid = mk('circle', { class: 'wc-mid', cx: 0, cy: 0, r: R_IN.toFixed(2), 'stroke-width': SW.toFixed(2), opacity: 0 })
  const inner = mk('circle', { class: 'wc-in', cx: OFF.toFixed(2), cy: 0, r: R_IN.toFixed(2), 'stroke-width': SW.toFixed(2) })
  svg.append(outer, mid, inner)
  host.appendChild(svg)
  document.body.appendChild(host)
  document.body.classList.add('wcur-hide-native')

  const chan = (v: number) => {
    v /= 255
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  }
  const groundIsLight = (node: Element | null) => {
    let e: Element | null = node
    while (e && e.nodeType === 1) {
      const bg = getComputedStyle(e).backgroundColor
      const m = bg && bg.match(/rgba?\(([^)]+)\)/)
      if (m) {
        const v = m[1].split(',').map(parseFloat)
        const a = v.length > 3 ? v[3] : 1
        if (a > 0.5) return 0.2126 * chan(v[0]) + 0.7152 * chan(v[1]) + 0.0722 * chan(v[2]) > 0.34
      }
      e = e.parentElement
    }
    return true
  }

  let tx = -300, ty = -300, cx = -300, cy = -300
  let vx = 0, vy = 0, ang = 0, angT = 0, morph = 0, seen = false
  let wasSolid = false, pulse = 0, shrink = 0
  const cl = document.body.classList

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    vx = vx * 0.72 + (e.clientX - tx) * 0.28
    vy = vy * 0.72 + (e.clientY - ty) * 0.28
    tx = e.clientX; ty = e.clientY
    if (!seen) { cx = tx; cy = ty; seen = true }
    cl.add('wcur-on')
  }, { passive: true, signal })
  document.addEventListener('mouseleave', () => cl.remove('wcur-on'), { signal })
  document.addEventListener('mouseenter', () => { if (seen) cl.add('wcur-on') }, { signal })
  window.addEventListener('blur', () => cl.remove('wcur-on'), { signal })
  window.addEventListener('focus', () => { if (seen) cl.add('wcur-on') }, { signal })
  document.addEventListener('visibilitychange', () => { if (!document.hidden && seen) cl.add('wcur-on') }, { signal })

  /* Solid things earn the full wheel; text links only get a dot. */
  const SOLID_SEL = 'button, .cta, .card, .chip, .fchip, .qopt, .st, .ba, .mk, .langtog, .lg a, .mark'
  const TEXT_SEL = 'a, [role="link"]'
  const DOT_OUT = 4.4, DOT_IN = 1.9

  const loop = () => {
    if (!isAlive()) return
    cx += (tx - cx) * 0.55
    cy += (ty - cy) * 0.55
    host.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`

    const under = seen ? document.elementFromPoint(tx, ty) : null
    const solid = !!under?.closest(SOLID_SEL)
    const textish = !solid && !!under?.closest(TEXT_SEL)
    cl.toggle('wcur-hot', solid || textish)
    cl.toggle('wcur-dot', textish)
    if (under) cl.toggle('wcur-ink', !groundIsLight(under))

    morph += ((solid ? 1 : 0) - morph) * 0.16
    shrink += ((textish ? 1 : 0) - shrink) * 0.2
    const m = morph, sh = shrink

    if (Math.abs(vx) + Math.abs(vy) > 0.6) angT = Math.atan2(vy, vx)
    const da = ((angT - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI
    ang += da * 0.16

    outer.setAttribute('r', (R_OUT * (1 + 0.06 * m) * (1 - sh) + DOT_OUT * sh).toFixed(2))
    inner.setAttribute('r', (R_IN * (1 - sh) + DOT_IN * sh).toFixed(2))
    inner.style.fill = sh > 0.5 ? 'var(--wc-b)' : 'none'

    const off = OFF * (1 - m) * (1 - sh)
    inner.setAttribute('cx', (Math.cos(ang) * off).toFixed(2))
    inner.setAttribute('cy', (Math.sin(ang) * off).toFixed(2))
    inner.style.stroke = m < 0.5 ? 'var(--wc-b)' : 'var(--wc-a)'

    if (solid && !wasSolid) pulse = 1
    wasSolid = solid
    pulse *= 0.9
    if (pulse < 0.004) pulse = 0
    const g = m * (1 - sh)
    mid.setAttribute('r', (R_IN + (R_MID - R_IN) * g + pulse * 3.6).toFixed(2))
    mid.setAttribute('opacity', g.toFixed(3))
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)

  return () => {
    host.remove()
    cl.remove('wcur-hide-native', 'wcur-on', 'wcur-hot', 'wcur-dot', 'wcur-ink')
  }
}

function startEyes(signal: AbortSignal, isAlive: () => boolean) {
  type Eye = { els: NodeListOf<Element>; disc: Element | null; c: { cx: number; cy: number }; a: number; t: number; base: string[] }
  const mkEye = (sel: string, discSel: string, c: Eye['c']): Eye => {
    const els = document.querySelectorAll(sel)
    return { els, disc: document.querySelector(discSel), c, a: 0, t: 0, base: Array.from(els, (el) => el.getAttribute('transform') || '') }
  }
  const eyes = [mkEye('.eye-tw', '.disc-tw', EYE.tw), mkEye('.eye-kh', '.disc-kh', EYE.kh)].filter((e) => e.els.length && e.disc)
  if (!eyes.length) return

  let mx = 0, my = 0, aiming = false
  window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; aiming = true }, { passive: true, signal })
  document.addEventListener('pointerleave', () => { aiming = false; eyes.forEach((e) => (e.t = e.a)) }, { signal })

  const frame = () => {
    if (!isAlive()) return
    eyes.forEach((e) => {
      const b = e.disc!.getBoundingClientRect()
      if (!b.width) return
      if (aiming) e.t = (Math.atan2(my - (b.top + b.height / 2), mx - (b.left + b.width / 2)) * 180) / Math.PI
      e.a += (((e.t - e.a + 540) % 360) - 180) * 0.14
      const t = `rotate(${e.a.toFixed(2)} ${e.c.cx} ${e.c.cy}) translate(${ORBIT} 0)`
      e.els.forEach((el, k) => el.setAttribute('transform', `${t} ${e.base[k]}`))
    })
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
