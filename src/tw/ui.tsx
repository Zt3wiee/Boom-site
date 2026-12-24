import React from 'react'

import { unmark } from './previewMark'
import { SVG } from './svgs'
import type { Locale, Strings } from './data'
import { other, otherLabel } from './data'

const css = (o: Record<string, string | number>) => o as React.CSSProperties

/** The five-chevron section link. */
export function MoreLink({ label, href, lang, cls = '', topic = '' }: { label: string; href: string; lang: string; cls?: string; topic?: string }) {
  const to = href.startsWith('/') ? `/${lang}${href}` : href
  const away = /^https?:/i.test(to)
  return (
    <a className={cls ? `more ${cls}` : 'more'} href={to} data-topic={topic || undefined} target={away ? '_blank' : undefined} rel={away ? 'noopener noreferrer' : undefined}>
      <span className="mlab">{label}</span>
      <svg className="arrows" viewBox="-13 -8.5 70 17" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            d="M 0 0 L -5.89 3.26 L -11.79 6.52 L -11.66 -0.21 L -11.54 -6.95 L -5.77 -3.47 Z"
            fill={i === 4 ? 'var(--red)' : 'var(--arrow-blue, var(--blue))'}
            stroke={i === 4 ? 'var(--red)' : 'var(--arrow-blue, var(--blue))'}
            style={css({ '--i': i, '--x': (i * 12.6).toFixed(1) })}
          />
        ))}
      </svg>
    </a>
  )
}

/** Belt between chapters. */
export function Break({ mode = 'chapter' }: { mode?: 'chapter' | 'ask' }) {
  return (
    <div className={mode === 'ask' ? 'brk brk-ask' : 'brk'} aria-hidden="true">
      <span></span>
    </div>
  )
}

/** Renders a raw brand SVG as the only child of `Tag`, so the DOM matches the original exactly. */
export function Glyph({ name, className, Tag = 'span' }: { name: string; className?: string; Tag?: 'span' | 'div' }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: SVG[name] ?? '' }} />
}

export const STATION_GLYPH: Record<string, string> = {
  strategy: 'boom-x13-cube',
  design: 'boom-17-notch-circle',
  digital: 'boom-20-counter-grid',
  campaigns: 'boom-22-arc-fan',
}

export const StationSlash = () => (
  <svg className="stn-sl" viewBox="-7.7 -67.7 90.34 75.4" aria-hidden="true">
    <line x1="0" y1="0" x2="74.94" y2="-60" stroke="var(--red)" strokeWidth="10" />
  </svg>
)

/* ---------------- Deco ---------------- */
type DecoMark = { m: string; x: number; y: number; s: number; r: number }
const DECO_SVG: Record<string, string> = {
  ruleBlue: 'boom-x01-rule-blue', dotBlue: 'boom-x02-dot-blue', triRed: 'boom-x03-triangle-red',
  ruleRedS: 'boom-x07-rule-red-short', triBlue: 'boom-x09-triangle-blue', dotRed: 'boom-x11-dot-red',
  ruleRed: 'boom-x12-rule-red', cone: 'boom-x08-cone', flask: 'boom-x15-flask', pulley: 'boom-x04-pulley',
  counter: 'boom-x05-counter-row-red', outNN: 'boom-x10-outline-NN',
}
/* Decorative marks are free; representational marks are owned (see the original Deco.astro). Margins only. */
const DECO_SETS: Record<string, DecoMark[]> = {
  a: [{ m: 'flask', x: 90, y: 40, s: 40, r: 0 }, { m: 'dotBlue', x: 86, y: 22, s: 17, r: 0 }, { m: 'triRed', x: 74, y: 66, s: 15, r: 12 }, { m: 'ruleRedS', x: 92, y: 78, s: 26, r: 0 }],
  b: [{ m: 'ruleBlue', x: 88, y: 30, s: 44, r: 0 }, { m: 'dotRed', x: 72, y: 74, s: 15, r: 0 }],
  c: [{ m: 'cone', x: 76, y: 40, s: 34, r: 0 }, { m: 'triBlue', x: 90, y: 18, s: 16, r: -8 }, { m: 'dotRed', x: 78, y: 84, s: 14, r: 0 }],
  d: [{ m: 'counter', x: 82, y: 46, s: 62, r: 0 }, { m: 'ruleRed', x: 91, y: 26, s: 32, r: 0 }, { m: 'dotBlue', x: 76, y: 70, s: 16, r: 0 }, { m: 'triRed', x: 87, y: 88, s: 14, r: 22 }],
  e: [{ m: 'dotBlue', x: 89, y: 34, s: 16, r: 0 }, { m: 'ruleRedS', x: 75, y: 80, s: 24, r: 0 }],
  f: [{ m: 'pulley', x: 88, y: 42, s: 54, r: 0 }, { m: 'triBlue', x: 84, y: 24, s: 15, r: 6 }, { m: 'ruleBlue', x: 93, y: 62, s: 38, r: 0 }, { m: 'dotRed', x: 71, y: 88, s: 14, r: 0 }],
  g: [{ m: 'outNN', x: 80, y: 40, s: 44, r: 0 }, { m: 'dotRed', x: 88, y: 20, s: 16, r: 0 }, { m: 'triRed', x: 73, y: 58, s: 15, r: -14 }],
  i: [{ m: 'ruleBlue', x: 90, y: 74, s: 40, r: 0 }, { m: 'dotRed', x: 77, y: 88, s: 15, r: 0 }],
  h: [{ m: 'ruleBlue', x: 82, y: 16, s: 46, r: 0 }, { m: 'dotBlue', x: 93, y: 34, s: 18, r: 0 }, { m: 'triBlue', x: 78, y: 47, s: 16, r: 18 }, { m: 'ruleRedS', x: 90, y: 62, s: 28, r: 0 }],
}
export function Deco({ set }: { set: string }) {
  return (
    <div className="deco" aria-hidden="true">
      {(DECO_SETS[set] ?? []).map((it, i) => (
        <span
          key={i}
          className="deco-i"
          style={{ left: `${it.x}%`, top: `${it.y}%`, width: it.s, transform: `translate(-50%,-50%) rotate(${it.r}deg)` }}
          dangerouslySetInnerHTML={{ __html: SVG[DECO_SVG[it.m]] }}
        />
      ))}
    </div>
  )
}

/* ---------------- chrome ---------------- */
export function BeltRail({ s }: { s: Strings }) {
  return (
    <>
      <div id="rail" aria-hidden="true">
        <svg id="railsvg" viewBox="0 0 88 800" preserveAspectRatio="none">
          <path id="beltbg" className="belt-bg" d=""></path>
          <path id="barA" className="barA" d=""></path>
          <path id="barB" className="barB" d=""></path>
          <g id="wTop"><circle className="wheel" cx="44" cy="70" r="17"></circle><line className="spoke" x1="44" y1="53" x2="44" y2="87"></line></g>
          <g id="wBot"><circle className="wheel" cx="44" cy="730" r="17"></circle><line className="spoke" x1="44" y1="713" x2="44" y2="747"></line></g>
        </svg>
      </div>
      <div id="railLabel" data-labels={JSON.stringify(s.rail)}><span id="railtext">{s.rail.hero}</span></div>
    </>
  )
}

export function MobileBelt() {
  return (
    <div id="mbelt" aria-hidden="true">
      <svg id="mbeltsvg">
        <path id="mbg" className="belt-bg" d=""></path>
        <path id="mbarA" className="barA" d=""></path>
        <path id="mbarB" className="barB" d=""></path>
        <g id="mwL"><circle className="wheel" r="8"></circle><line className="spoke"></line></g>
        <g id="mwR"><circle className="wheel" r="8"></circle><line className="spoke"></line></g>
      </svg>
    </div>
  )
}

/* the belt is paths 6 and 7 of the mark; tag them so the header can give them a stroke back */
const headerMark = (() => {
  let n = -1
  return SVG.markSolid.replace(/<path/g, () => { n += 1; return n === 6 || n === 7 ? '<path class="belt"' : '<path' })
})()

export function SiteHeader({ lang, s, logo }: { lang: Locale; s: Strings; logo?: string }) {
  const alt = other[lang]
  return (
    <header>
      {logo ? (
        // A logo chosen in the admin replaces the built-in mark (and the scroll-fly animation, which needs the SVG).
        <a className="mk mk-img" href={`/${lang}/`} aria-label="BOOM — home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt="BOOM" />
        </a>
      ) : (
        <a className="mk" href={`/${lang}/`} aria-label="BOOM — home" dangerouslySetInnerHTML={{ __html: headerMark }} />
      )}
      <nav id="nav">
        {(s.nav as { key: string; href: string; label: string }[]).map((n) => (
          <a key={n.key} className="nl" data-key={n.key} href={n.href.startsWith('#') ? `/${lang}/${n.href}` : `/${lang}${n.href}`}>{n.label}</a>
        ))}
      </nav>
      <a className="langtog" href={`/${alt}/`} hrefLang={alt}>
        <span className="ball l" aria-hidden="true"><i></i></span>
        <span className="ball r" aria-hidden="true"><i></i></span>
        <span className="lt-label">{otherLabel[lang]}</span>
      </a>
    </header>
  )
}

const contactHref = (raw: string) => {
  const v = unmark(raw)
  return v.includes('@') ? `mailto:${v}` : v.trim().startsWith('+') ? `tel:${v.replace(/\([^)]*\)/g, '').replace(/[^0-9+]/g, '')}` : ''
}

export function SiteFooter({ lang, s: all, ask }: { lang: Locale; s: Strings; ask?: string }) {
  const s = all.footer
  const nav = all.nav as { href: string; label: string }[]
  const year = new Date().getFullYear()
  return (
    <footer id="talk">
      <Deco set="h" />
      <div className="wrap">
        <div className="foot-ask">
          <div className="eyebrow">{s.eyebrow}</div>
          <h2>{ask || s.ask}</h2>
          <p className="foot-sub">{s.sub}</p>
          <a className="big-mail" href={`mailto:${s.email}`}>{s.email}</a>

          <form className="foot-form" id="talkForm" noValidate data-endpoint="/api/contact" data-sending={s.fSending} data-sent={s.fSent} data-err={s.fErr}>
            <div className="ff-chips ff-wide">
              <span className="ff-chips-l">{s.qLabel}</span>
              <div className="ff-chiprow">
                {(s.qOpts as string[]).map((o) => (
                  <button key={o} type="button" className="fchip" data-chip={o} aria-pressed="false">{o}</button>
                ))}
              </div>
              <input type="hidden" name="topic" defaultValue="" />
            </div>
            <label className="ff"><span>{s.fName}</span><input type="text" name="name" autoComplete="name" required /></label>
            <label className="ff"><span>{s.fEmail}</span><input type="email" name="email" autoComplete="email" required /></label>
            <label className="ff ff-wide"><span>{s.fMsg}</span><textarea name="message" rows={3} required></textarea></label>
            <div className="ff-hp" aria-hidden="true">
              <label>Company<input type="text" name="company" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <button className="cta ff-send" type="submit">
              <span className="ball l" aria-hidden="true"><i></i></span>
              <span className="ball r" aria-hidden="true"><i></i></span>
              <span className="lab">{s.fSend}</span>
            </button>
            <p className="ff-msg ff-wide" id="talkMsg" role="status" aria-live="polite"></p>
          </form>
        </div>

        <div className="foot-cols">
          <div>
            <b>{s.colSite}</b>
            {nav.map((n) => <a key={n.href} href={`/${lang}${n.href}`}>{n.label}</a>)}
          </div>
          <div>
            <b>{s.colTaipei}</b>
            {(s.taipei as string[]).map((v) => {
              const h = contactHref(v)
              return h ? <a key={v} href={h}>{v}</a> : <span key={v}>{v}</span>
            })}
            {s.line && <a href={s.lineHref}>{s.line}</a>}
          </div>
          <div>
            <b>{s.colPP}</b>
            {(s.pp as { href: string; t: string; d?: string }[]).map((o) => (
              <span className="foot-khrow" key={o.href}>
                <a href={o.href} className="foot-kh">{o.t}</a>
                {o.d && <i>{o.d}</i>}
              </span>
            ))}
          </div>
          <div>
            <b>{s.colSocial}</b>
            {(s.social as { href: string; label: string }[]).map((v) => (
              <a key={v.href} href={v.href} target="_blank" rel="noopener noreferrer">{v.label}</a>
            ))}
          </div>
        </div>

        <div className="foot-base">
          <span>{s.legal}</span>
          <span className="foot-year" id="fyear" data-since="2017">&copy; 2017&ndash;{year}</span>
        </div>
      </div>
    </footer>
  )
}

/** Stamps <html data-page / data-rail> before first paint (the root layout cannot know the page). */
export function PageFlags({ page, rail = true }: { page?: string; rail?: boolean }) {
  const js = `var h=document.documentElement;${page ? `h.setAttribute('data-page',${JSON.stringify(page)});` : ''}${rail ? '' : "h.setAttribute('data-rail','off');"}`
  return <script dangerouslySetInnerHTML={{ __html: js }} />
}

/** Every page: flags, <main>, then the footer with this page's own ask. */
export function Page({ lang, s, page, ask, rail = true, children }: { lang: Locale; s: Strings; page?: string; ask?: string; rail?: boolean; children: React.ReactNode }) {
  return (
    <>
      <PageFlags page={page} rail={rail} />
      <main>{children}</main>
      <SiteFooter lang={lang} s={s} ask={ask} />
    </>
  )
}
