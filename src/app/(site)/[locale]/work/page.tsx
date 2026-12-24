import type { Metadata } from 'next'
import type React from 'react'

import { cats as catsOf, getWork, requireSite, type WorkItem } from '@/tw/data'
import { Glyph, MoreLink, Page, STATION_GLYPH } from '@/tw/ui'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { s } = await requireSite((await params).locale)
  return { title: s.siteTitle, description: s.siteDescription }
}

export default async function WorkIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { s, locale: lang } = await requireSite((await params).locale)
  const p = s.pages.work
  const belt = s.belt.stations as { key: string; a: string; b: string }[]
  const stationOf = (k: string) => belt.find((b) => b.key === k)
  const SUBS = s.subs as Record<string, { s: string; t: string }>
  /* one entry, one station: `sub` holds the services of this entry's own station */
  const labelsOf = (d: WorkItem) => {
    const own = d.sub.filter((k) => SUBS[k] && SUBS[k].s === d.category).map((k) => SUBS[k].t)
    return own.length ? own : [stationOf(d.category)?.b as string]
  }
  const cards = await getWork(lang)
  return (
    <Page lang={lang} s={s} page="work" ask={p.cta}>
      <section id="work" className="circle">
        <div className="wrap">
          <div className="eyebrow reveal">{p.eyebrow}</div>
          <h2 className="reveal">{p.title}</h2>
          <p className="lede reveal" style={{ marginTop: 26 }}>{p.lede}</p>

          <div className="wclient" id="workClient" hidden>
            <span className="wclient-k" id="workClientK" data-tpl={p.clientNote}></span>
            <button className="wclient-x" type="button" id="workClientX">{p.clientClear}</button>
          </div>

          <div className="wfilter reveal" role="group" aria-label={p.filterLabel}>
            {catsOf(s).map((c, i) => (
              <button className="wchip" type="button" data-cat={c.key} key={c.key} aria-pressed={i === 0 ? 'true' : 'false'}>{c.label}</button>
            ))}
          </div>

          <div className="wgrid" id="workGrid">
            {cards.map((e, i) => (
              <a
                key={e.slug}
                className={i === 0 ? 'wcard wcard-lead reveal' : 'wcard reveal'}
                data-cat={e.category}
                data-client={e.client}
                href={`/${lang}/work/${e.slug}/`}
                style={{ '--a': e.accent, '--b': e.accentAlt, '--t': e.tint } as React.CSSProperties}
              >
                <div className="wcover">
                  {e.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.cover} alt={e.title} loading="lazy" />
                  ) : (
                    <span className="wcover-n">{String(i + 1).padStart(2, '0')}</span>
                  )}
                </div>
                <div className="wmeta">
                  <Glyph className="wgl" name={STATION_GLYPH[e.category]} />
                  <span className="wcat">
                    <b>{stationOf(e.category)?.a}</b>
                    <i aria-hidden="true">/</i>
                    <em>{labelsOf(e).join(' + ')}</em>
                  </span>
                  <span className="wyear">{e.year}</span>
                </div>
                <h3>{e.title}</h3>
                {e.summary && <p className="wsum">{e.summary}</p>}
                <span className="wbar" aria-hidden="true"></span>
              </a>
            ))}
          </div>
          <p className="wempty" id="workEmpty" hidden={cards.length > 0}>{s.pages.empty}</p>

          <div className="work-svc reveal">
            <MoreLink lang={lang} label={p.svcLink} href="/services/" />
          </div>
        </div>
      </section>
    </Page>
  )
}
