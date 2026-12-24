import type { Metadata } from 'next'
import type React from 'react'

import { requireSite } from '@/tw/data'
import { Deco, Glyph, Page, STATION_GLYPH, StationSlash } from '@/tw/ui'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { s } = await requireSite((await params).locale)
  return { title: s.siteTitle, description: s.siteDescription }
}

type Tier = { p: string; t: string; d: string }
type Svc = { t: string; d: string; basis: string; tiers: Tier[] }
type St = { key: string; n: string; more?: string; services: Svc[] }

export default async function Services({ params }: { params: Promise<{ locale: string }> }) {
  const { s, locale: lang } = await requireSite((await params).locale)
  const p = s.pages.services
  const belt = s.belt.stations as { key: string; a: string; b: string; d: string }[]
  const stationOf = (key: string) => belt.find((b) => b.key === key)
  return (
    <Page lang={lang} s={s} page="services" ask={p.ctaLabel}>
      <section id="services" className="circle">
        <Deco set="i" />
        <div className="wrap">
          <div className="eyebrow reveal">{p.eyebrow}</div>
          <h2 className="reveal">{p.title}</h2>
          <p className="lede reveal" style={{ marginTop: 26 }}>{p.lede}</p>
          {p.note && <p className="svc-note reveal">{p.note}</p>}
        </div>
      </section>

      {(p.stations as St[]).map((st) => (
        <section className="svc" id={st.key} key={st.key}>
          <div className="wrap">
            <div className="svc-head reveal">
              <span className="n">{st.n}</span>
              <h3 className="stn">
                <span className="stn-a">{stationOf(st.key)?.a}</span>
                <StationSlash />
                <span className="stn-b">{stationOf(st.key)?.b}</span>
              </h3>
              <Glyph className="svc-gl" Tag="div" name={STATION_GLYPH[st.key]} />
            </div>
            <p className="svc-body reveal">{st.more || stationOf(st.key)?.d || ''}</p>

            <div className="svcs reveal">
              {st.services.map((sv) => (
                <div className="svcs-row" key={sv.t}>
                  <div className="svcs-head">
                    <h4>{sv.t}</h4>
                    <span className={`basis basis-${sv.basis}`}>
                      {sv.basis === 'monthly' ? p.basisMonthly : sv.basis === 'project' ? p.basisProject : p.basisScoped}
                    </span>
                  </div>
                  <p className="svcs-d">{sv.d}</p>
                  {(sv.tiers?.length ?? 0) > 0 && (
                    <div className="tiers">
                      {sv.tiers.map((tr, ti) => (
                        <div className="tier" key={ti} style={{ '--ti': ti } as React.CSSProperties}>
                          <div className="tier-p">
                            <span className="tier-from">{p.from_}</span>
                            <b>{p.currency}{tr.p}</b>
                            {sv.basis === 'monthly' && <span className="tier-per">{p.perMonth}</span>}
                          </div>
                          <h5>{tr.t}</h5>
                          <p>{tr.d}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}
    </Page>
  )
}
