import { RichText } from '@payloadcms/richtext-lexical/react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type React from 'react'

import { getWork, requireSite, type WorkItem } from '@/tw/data'
import { Glyph, MoreLink, Page, STATION_GLYPH } from '@/tw/ui'

type P = { params: Promise<{ locale: string; slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params
  const { locale: lang } = await requireSite(locale)
  const d = (await getWork(lang)).find((x) => x.slug === slug)
  return d ? { title: `${d.title} — BOOM`, description: d.summary } : {}
}

export default async function Case({ params }: P) {
  const { locale, slug } = await params
  const { s, locale: lang } = await requireSite(locale)
  const peers = await getWork(lang)
  const d = peers.find((x) => x.slug === slug)
  if (!d) notFound()

  const c = s.pages.cs
  const belt = s.belt.stations as { key: string; a: string; b: string }[]
  const station = belt.find((b) => b.key === d.category)
  const SUBS = s.subs as Record<string, { s: string; t: string }>

  const own = (e: WorkItem) => e.sub.filter((k) => SUBS[k] && SUBS[k].s === e.category).map((k) => SUBS[k].t)
  const subs = own(d).length ? own(d) : [station?.b as string]

  /* the same client's other cases, then the next project (stepping over those) */
  const at = peers.findIndex((e) => e.slug === d.slug)
  const kin = d.client ? peers.filter((e) => e.slug !== d.slug && e.client === d.client) : []
  const onward = peers.filter((e) => e.slug !== d.slug && !kin.includes(e))
  const next = onward[at % Math.max(1, onward.length)] ?? peers[(at + 1) % peers.length]

  const CARDS = kin.length === 5 ? 5 : 4
  const kinCards: WorkItem[] = []
  const seen = new Set<string>()
  for (const e of kin) {
    if (kinCards.length >= CARDS) break
    if (seen.has(e.category)) continue
    seen.add(e.category); kinCards.push(e)
  }
  for (const e of kin) {
    if (kinCards.length >= CARDS) break
    if (!kinCards.includes(e)) kinCards.push(e)
  }
  const kinRest = kin.filter((e) => !kinCards.includes(e))
  const kinHead = (kin.length > 1 ? (c.moreN as string).replace('{n}', String(kin.length)) : (c.more as string)).split('{c}')
  const labelFor = (e: WorkItem) => {
    const st = belt.find((b) => b.key === e.category)
    const labels = e.sub.map((x) => SUBS[x]?.t).filter(Boolean)
    return { a: st?.a, b: labels.length ? labels.join(' + ') : st?.b }
  }

  const cells: string[] = d.gallery.length ? d.gallery : Array.from({ length: 6 }, (_, i) => String(i + 1))
  const beats = [
    { k: c.arrived, v: d.arrived },
    { k: c.real, v: d.real },
    { k: c.made, v: d.made },
  ].filter((b) => b.v)
  const hasStory = beats.length > 0 || !!d.outcome || !!d.liveUrl || !!d.body
  const zh = lang === 'zh'
  const wcat = (
    <span className="wcat"><b>{station?.a}</b><i>/</i><em>{subs.join(' + ')}</em></span>
  )

  return (
    <Page lang={lang} s={s} page="work" ask={s.pages.work.cta} rail={false}>
      <article id="case" style={{ '--a': d.accent, '--b': d.accentAlt, '--t': d.tint } as React.CSSProperties}>
        <div className="case-bar" id="caseBar" aria-hidden="true">
          <div className="wrap case-bar-in">
            <span className="case-bar-t">{d.title}</span>
            {wcat}
          </div>
        </div>

        <div className="case-head wrap">
          <div className="case-crumb"><a href={`/${lang}/work/`}>{c.back}</a></div>
          <h1 className="reveal">{d.title}</h1>
          {d.summary && <p className="case-lede reveal">{d.summary}</p>}
          <dl className="case-facts reveal">
            {d.client && <div><dt>{zh ? '客戶' : 'Client'}</dt><dd>{d.client}</dd></div>}
            {d.year && <div><dt>{zh ? '年份' : 'Year'}</dt><dd>{d.year}</dd></div>}
            <div><dt>{zh ? '做了什麼' : 'Work'}</dt><dd>{subs.join(', ')}</dd></div>
          </dl>
        </div>

        <section className="reel reveal" aria-label={c.gallery}>
          <div className="reel-stage">
            <div className="reel-track" id="reelTrack">
              {cells.map((src, i) => (
                <figure className={i === 0 ? 'cell on' : 'cell'} data-i={i} key={i}>
                  <button type="button" className="cell-hit" aria-label={`${i + 1} ${c.of} ${cells.length}`}>
                    {d.gallery.length ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt="" loading={i < 2 ? 'eager' : 'lazy'} />
                    ) : (
                      <span className="cell-n">{String(i + 1).padStart(2, '0')}</span>
                    )}
                  </button>
                </figure>
              ))}
            </div>
          </div>

          <div className="reel-belt">
            <span className="reel-band" id="reelBand" aria-hidden="true"></span>
            <div className="wrap reel-ctl">
              <button className="reel-wheel l" type="button" id="reelPrev" aria-label={c.prev}>
                <svg className="wh-ar" viewBox="0 0 22 14" aria-hidden="true"><path d="M18 7H5M11 1L4 7l7 6" /></svg>
              </button>
              <button className="reel-wheel r" type="button" id="reelNext" aria-label={c.next2}>
                <svg className="wh-ar" viewBox="0 0 22 14" aria-hidden="true"><path d="M4 7h13M11 1l7 6-7 6" /></svg>
              </button>
            </div>
          </div>

          <div className="wrap reel-foot">
            <div className="reel-station">
              <Glyph className="reel-gl" name={STATION_GLYPH[d.category]} />
              <span className="reel-k">{zh ? '站別' : 'Station'}</span>
              {wcat}
            </div>
            <div className="reel-right">
              <span className="reel-count"><b id="reelNow">01</b> {c.of} {String(cells.length).padStart(2, '0')}</span>
              <MoreLink lang={lang} label={c.station} href={`/services/#${d.category}`} cls="more-s" />
            </div>
          </div>

          {hasStory && (
            <div className="wrap">
              <a className="case-cue" href="#story">
                <span>{c.scroll}</span>
                <svg viewBox="0 0 14 22" aria-hidden="true"><path d="M7 0v18M1 12l6 7 6-7" /></svg>
              </a>
            </div>
          )}
        </section>

        <div className="wrap case-body" id="story">
          {beats.map((b, i) => (
            <section className="beat reveal" key={i}>
              <div className="beat-k"><span className="beat-n">{String(i + 1).padStart(2, '0')}</span>{b.k}</div>
              <p>{b.v}</p>
            </section>
          ))}
          {d.outcome && (
            <section className="beat beat-out reveal">
              <div className="beat-k">{c.outcome}</div>
              <p>{d.outcome}</p>
            </section>
          )}
          <div className="case-more reveal">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {d.body ? <RichText data={d.body as any} /> : null}
          </div>
          {d.liveUrl && <p className="reveal"><MoreLink lang={lang} label={c.visit} href={d.liveUrl} /></p>}
        </div>

        <dialog id="reelLb" className="rlb" aria-label={c.gallery}>
          <form method="dialog"><button className="lb-x" aria-label={c.close}>&#215;</button></form>
          <div className="rlb-stage" id="rlbStage"></div>
          <p className="rlb-cap"><span id="rlbNow">01</span> {c.of} {String(cells.length).padStart(2, '0')}</p>
        </dialog>

        {kin.length > 0 && (
          <section className="wrap case-kin reveal">
            <div className="case-next-k">
              {kinHead[0]}
              <a className="kin-all" href={`/${lang}/work/?client=${encodeURIComponent(d.client ?? '')}`}>{d.client ?? d.title}</a>
              {kinHead[1]}
            </div>
            <div className="kin">
              {kinCards.map((k) => (
                <a className="kin-card" key={k.slug} href={`/${lang}/work/${k.slug}/`} style={{ '--a': k.accent, '--b': k.accentAlt } as React.CSSProperties}>
                  <span className="kin-sw"></span>
                  <div className="kin-t">
                    <span className="wcat"><b>{labelFor(k).a}</b><i aria-hidden="true">/</i><em>{labelFor(k).b}</em></span>
                    <h3>{k.title}</h3>
                  </div>
                </a>
              ))}
            </div>
            {kinRest.length > 0 && (
              <ul className="kin-list">
                {kinRest.map((k) => (
                  <li key={k.slug}>
                    <a href={`/${lang}/work/${k.slug}/`}>
                      <span className="wcat"><b>{labelFor(k).a}</b><i aria-hidden="true">/</i><em>{labelFor(k).b}</em></span>
                      <span className="kin-lt">{k.title}</span>
                      <span className="kin-ly">{k.date?.slice(0, 4)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {next && (
          <nav className={kin.length > 0 ? 'wrap case-next case-next-after reveal' : 'wrap case-next reveal'}>
            <span className="case-next-k">{c.next}</span>
            <a href={`/${lang}/work/${next.slug}/`}>{next.title}</a>
          </nav>
        )}
      </article>
    </Page>
  )
}
