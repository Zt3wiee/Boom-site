import type { Metadata } from 'next'
import React from 'react'

import { FOUNDER_INDEX } from '@/lib/pageSections'
import { requireSite } from '@/tw/data'
import { AboutMark } from '@/tw/AboutMark'
import { Deco, Page } from '@/tw/ui'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { s } = await requireSite((await params).locale)
  return { title: s.siteTitle, description: s.siteDescription }
}

export default async function About({ params }: { params: Promise<{ locale: string }> }) {
  const { s, locale: lang, images } = await requireSite((await params).locale)
  const photo = images.aboutPhoto ?? '/tw/jason-lecture.jpg' // the admin's choice, else the original photo
  const p = s.pages.about
  const sections = p.sections as { n: string; h: string; ps: string[] }[]
  return (
    <Page lang={lang} s={s} page="about" ask={p.cta}>
      <section id="about" className="circle">
        <Deco set="a" />
        <div className="wrap">
          <div className="eyebrow reveal">{p.eyebrow}</div>
          <h2 className="reveal abt-h">{p.title}</h2>
          <p className="lede reveal" style={{ marginTop: 26 }}>{p.lede}</p>
        </div>
      </section>

      {sections.map((sec, si) => (
        <section className="abt" key={sec.n}>
          <div className="wrap abt-grid">
            <div className="abt-side reveal">
              <span className="n">{sec.n}</span>
              <h3>{sec.h}</h3>
            </div>
            <AboutMark i={si + 1} />
            <div className="abt-body reveal">
              {si === FOUNDER_INDEX && (
                <figure className="abt-thumb">
                  <button type="button" className="abt-thumb-btn" data-lb aria-label={p.photoZoom}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo} width={200} alt={p.photoAlt} loading="lazy" decoding="async" />
                    <span className="abt-thumb-cue" aria-hidden="true"></span>
                  </button>
                  <figcaption>{p.photoCap}</figcaption>
                </figure>
              )}
              {sec.ps.map((para, pi) => (
                <p key={pi} style={{ '--pi': pi } as React.CSSProperties}>{para}</p>
              ))}
            </div>
          </div>
        </section>
      ))}

      <dialog id="photoLb" className="lb" aria-label={p.photoZoom}>
        <form method="dialog"><button className="lb-x" aria-label={p.photoClose}>&#215;</button></form>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={p.photoAlt} />
        <p className="lb-cap">{p.photoCap}</p>
      </dialog>
    </Page>
  )
}
