import React from 'react'

import { cats as catsOf, byNewest, type Locale, type Strings, type WorkItem } from './data'
import { SVG } from './svgs'
import { Deco, Glyph, MoreLink, STATION_GLYPH, StationSlash } from './ui'

const mt = (n: number) => ({ marginTop: n })
const INTRO_SVG = '<svg class="intro" id="introSvg" viewBox="206.443 509.432 181.058 106.776" aria-hidden="true"></svg>'

export function Hero({ lang, s: all }: { lang: Locale; s: Strings }) {
  const s = all.hero
  return (
    <section id="hero">
      <div className="wrap">
        <div className="heromark" id="hmark" dangerouslySetInnerHTML={{ __html: SVG.markAnimated + INTRO_SVG }} />
        <div className="eyebrow">
          {s.eyebrowMark && <span className="zh-mark">{s.eyebrowMark}</span>}
          {(s.eyebrowParts as string[]).map((part, i) => (
            <React.Fragment key={i}>
              {i > 0 && (
                <svg className="sep" viewBox="-7.7 -67.7 90.34 75.4" aria-hidden="true">
                  <line x1="0" y1="0" x2="74.94" y2="-60" stroke="var(--red)" strokeWidth="10" />
                </svg>
              )}
              <span>{part}</span>
            </React.Fragment>
          ))}
        </div>
        <h1>{s.titleA}<br />{s.titleB}</h1>
        <p className="hero-sub">{s.sub} <b>{s.subBold}</b>{lang === 'zh' ? '。' : '.'}</p>
        <p className="capline">{s.caption}</p>
        <div className="hero-cta">
          <a className="cta" href="#talk">
            <span className="ball l" aria-hidden="true"><i></i></span><span className="ball r" aria-hidden="true"><i></i></span>
            <span className="lab">{s.ctaSecondary}</span><span className="arr" aria-hidden="true">&rarr;</span></a>
          <a className="cta ghost" href="#work">
            <span className="ball l" aria-hidden="true"><i></i></span><span className="ball r" aria-hidden="true"><i></i></span>
            <span className="lab">{s.ctaPrimary}</span></a>
        </div>
        <div className="scrollcue"><span className="dot"></span><span>{s.scroll}</span></div>
      </div>
    </section>
  )
}

export function Why({ lang, s: all }: { lang: Locale; s: Strings }) {
  const s = all.belief
  return (
    <section id="why" className="circle">
      <Deco set="a" />
      <div className="wrap">
        <div className="stage reveal"><span className="stage-n">01</span><span>{s.eyebrow}</span></div>
        <h2 className="belief reveal">{s.title}</h2>
        <div className="belief-body reveal">
          <p>{s.p1}</p>
          <p>{s.p2}</p>
          <p>{s.p3}</p>
          <p className="term">{s.term}</p>
        </div>
        <p className="payoff reveal">{s.payoff}</p>
        <MoreLink lang={lang} label={s.more} href={s.moreHref} cls="reveal" />
      </div>
    </section>
  )
}

export function How({ s: all }: { s: Strings }) {
  const s = all.how
  return (
    <section id="how" className="circle">
      <Deco set="b" />
      <div className="wrap">
        <div className="stage reveal"><span className="stage-n">02</span><span>{s.eyebrow}</span></div>
        <h2 className="reveal pulley-h2">
          <span>{s.titleA}</span>
          <svg className="pulley" viewBox="-48 -21 96 42" aria-hidden="true">
            <line className="pbelt" x1="-26.4" y1="-16.5" x2="26.4" y2="-16.5" />
            <line className="pbelt" x1="-26.4" y1="16.5" x2="26.4" y2="16.5" />
            <g className="pw pw-l" transform="translate(-26.4,0)">
              <circle className="prim" r="16.5" />
              <g className="porb"><circle className="phub" cx="4.6" cy="0" r="7.425" /></g>
            </g>
            <g className="pw pw-r" transform="translate(26.4,0)">
              <circle className="prim" r="16.5" />
              <g className="porb"><circle className="phub" cx="4.6" cy="0" r="7.425" /></g>
            </g>
          </svg>
          <span>{s.titleB}</span>
        </h2>
        <p className="how-cap reveal">{s.caption}</p>
        <p className="how-lead reveal">{s.lead}</p>
        <div className="belief-body reveal">
          <p>{s.p1}</p>
          <p>{s.p2}</p>
          <p dangerouslySetInnerHTML={{ __html: s.p3 }}></p>
        </div>
        <aside className="filter reveal">
          <b>{s.filterLabel}</b>
          <p>{s.filterBody}</p>
        </aside>
      </div>
    </section>
  )
}

export function Stations({ lang, s: all }: { lang: Lang2; s: Strings }) {
  const s = all.belt
  const anchors = ['strategy', 'design', 'digital', 'campaigns']
  return (
    <section id="what" className="circle">
      <div className="wrap">
        <div className="stage reveal"><span className="stage-n">03</span><span>{s.eyebrow}</span></div>
        <h2 className="reveal">{s.titleA}<br />{s.titleB}</h2>
        <p className="lede reveal" style={mt(26)}>{s.lede}</p>
        <div className="stations reveal">
          {(s.stations as { a: string; b: string; d: string }[]).map((st, i) => (
            <a key={i} className={`st st-${i + 1}`} href={`/${lang}/services/#${anchors[i]}`}>
              <span className="n">{String(i + 1).padStart(2, '0')}</span>
              <Glyph className="gl" Tag="div" name={['boom-x13-cube', 'boom-17-notch-circle', 'boom-20-counter-grid', 'boom-22-arc-fan'][i]} />
              <h3 className="stn">
                <span className="stn-a">{st.a}</span>
                <StationSlash />
                <span className="stn-b">{st.b}</span>
              </h3>
              <p>{st.d}</p>
              <span className="stgo" aria-hidden="true">
                <svg viewBox="-13 -8.5 20 17"><path d="M 0 0 L -5.89 3.26 L -11.79 6.52 L -11.66 -0.21 L -11.54 -6.95 L -5.77 -3.47 Z" /></svg>
              </span>
            </a>
          ))}
        </div>
        <MoreLink lang={lang} label={s.more} href={s.moreHref} cls="reveal" />
      </div>
    </section>
  )
}
type Lang2 = Locale

const SHOW = 6
const TILES = ['boom-25-wheel-tile', 'boom-26-engine-tile', 'boom-27-notch-tile', 'boom-28-counter-tile', 'boom-29-pulley-tile', 'boom-30-wheels-pair-tile']

export function WorkGrid({ lang, s: all, work }: { lang: Locale; s: Strings; work: WorkItem[] }) {
  const s = all.work
  const cats = catsOf(all)
  const labelOf = (k: string) => cats.find((c) => c.key === k)?.label ?? k
  const pool = [...work].sort(byNewest)
  const stations = cats.filter((c) => c.key !== 'all').map((c) => c.key)
  const chosen: WorkItem[] = []
  const take = (c?: WorkItem) => { if (c && !chosen.includes(c)) chosen.push(c) }
  pool.filter((c) => c.featured).forEach(take)
  for (const st of stations) if (!chosen.some((c) => c.category === st)) take(pool.find((c) => c.category === st))
  pool.forEach((c) => { if (chosen.length < SHOW) take(c) })
  const items = chosen.slice(0, Math.max(SHOW, stations.length)).sort(byNewest)
  return (
    <section id="work">
      <div className="wrap">
        <div className="eyebrow reveal">{s.eyebrow}</div>
        <h2 className="reveal">{s.titleA}{s.titleB && <br />}{s.titleB}</h2>
        <p className="lede reveal" style={mt(26)}>{s.lede}</p>
        <div className="works">
          {items.map((item, i) => (
            <a key={item.slug} className="card" data-cat={item.category} href={`/${lang}/work/${item.slug}/`}>
              <div className="sw">
                {item.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.cover} alt={item.title} loading="lazy" />
                ) : (
                  <Glyph className="swmark" name={TILES[i % TILES.length]} />
                )}
              </div>
              <div className="meta">
                <span className="ctag">
                  <span className="ctag-t">{labelOf(item.category)}</span>
                  <Glyph className="ctag-i" name={STATION_GLYPH[item.category]} />
                </span>
                <h3>{item.title}</h3>
              </div>
              <div className="bar"></div>
            </a>
          ))}
        </div>
        <MoreLink lang={lang} label={s.more} href={s.moreHref} cls="reveal" />
        {s.note && <div className="chamnote">{s.note}</div>}
      </div>
    </section>
  )
}

export function Voices({ s: all }: { s: Strings }) {
  const s = all.voices
  const items = s.items as { q: string; t?: string; name: string; role: string }[]
  return (
    <section id="voices" className="circle">
      <div className="wrap">
        <div className="stage reveal"><span className="stage-n">04</span><span>{s.eyebrow}</span></div>
        <h2 className="reveal">{s.titleA}{s.titleB && <br />}{s.titleB}</h2>
        <p className="lede reveal" style={mt(22)}>{s.lede}</p>
        {s.note && <p className="vnote reveal">{s.note}</p>}
        <div className="voice-rail reveal" id="vrail">
          <div className="voice-track" id="vtrack">
            {[...items, ...items].map((v, i) => (
              <figure className="voice" key={i} aria-hidden={i >= items.length ? 'true' : undefined}>
                <svg className="vq" viewBox="-36.5 -36.5 73 73" aria-hidden="true">
                  <path d="M 28.729,8.641 A 30,30 0 1 1 28.729,-8.641" fill="none" stroke={i % 2 === 0 ? 'var(--blue)' : 'var(--red)'} strokeWidth="5" />
                </svg>
                <blockquote>{v.q}</blockquote>
                {v.t && <p className="vt">{v.t}</p>}
                <figcaption><span className="vn">{v.name}</span><span className="vr">{v.role}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className="vdots reveal" id="vdots" role="group" aria-label={s.nav}>
          {items.map((_, i) => (
            <button key={i} className="vdot" type="button" aria-label={`${i + 1} / ${items.length}`} aria-current={i === 0 ? 'true' : undefined}><i></i></button>
          ))}
        </div>
      </div>
    </section>
  )
}

export function WhyTool({ lang, s: all }: { lang: Locale; s: Strings }) {
  const s = all.why
  const steps = s.steps as { q: string; opts: string[] }[]
  return (
    <section id="findwhy">
      <div className="wrap">
        <div className="eyebrow reveal">{s.eyebrow}</div>
        <h2 className="reveal">{s.titleA}<br />{s.titleB}</h2>
        <p className="lede reveal" style={mt(26)}>{s.lede}</p>
        <div className="q reveal" id="quiz" data-dx={JSON.stringify(s.dx)} data-rx={JSON.stringify(s.rx)}>
          <div className="qprog" id="qprog" aria-hidden="true">
            {steps.map((_, i) => <span className="qdot" key={i}><i></i></span>)}
          </div>
          {steps.map((step, i) => (
            <div className={i === 0 ? 'qstep on' : 'qstep'} data-step={i} key={i}>
              <h3>{step.q}</h3>
              <div className="qopts">
                {step.opts.map((o, n) => <button className="qopt" type="button" data-i={n} key={n}>{o}</button>)}
              </div>
            </div>
          ))}
          <div className="qstep" data-step={steps.length}>
            <div className="qh">{s.resultLabel}</div>
            <div className="result">
              <p className="qdx" id="qres"></p>
              <p className="qrx" id="qrx"></p>
              <p className="qfollow">{s.resultFollow}</p>
              <div className="qacts">
                <MoreLink lang={lang} label={s.more} href={s.moreHref} />
                <button className="btn" id="qreset" type="button">{s.reset}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Who({ s: all }: { s: Strings }) {
  const s = all.who
  return (
    <section id="who">
      <div className="wrap who">
        <div>
          <div className="eyebrow reveal">{s.eyebrow}</div>
          <h2 className="reveal">{s.title}</h2>
          <p className="lede reveal" style={mt(26)}>{s.lede}</p>
          <p className="who-more reveal">{s.lede2}</p>
          <p className="who-more reveal">{s.lede3}</p>
          {s.lede4 && <p className="who-more who-proof reveal">{s.lede4}</p>}
        </div>
        <div className="facts reveal">
          {(s.facts as { k: string; v: string }[]).map((f, i) => (
            <div className="fact" key={i}><b>{f.k}</b><span>{f.v}</span></div>
          ))}
        </div>
      </div>
    </section>
  )
}
