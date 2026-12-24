import type { Metadata } from 'next'
import React from 'react'

import { FOUNDER_INDEX } from '@/lib/pageSections'
import { requireSite } from '@/tw/data'
import { aboutPreview } from '@/tw/preview'
import { PreviewBanner, PreviewBridge } from '@/tw/PreviewBridge'
import { AboutMark } from '@/tw/AboutMark'
import { Deco, Page } from '@/tw/ui'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { s } = await requireSite((await params).locale)
  return { title: s.siteTitle, description: s.siteDescription }
}

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function About({ params, searchParams }: Props) {
  const site = await requireSite((await params).locale)
  const preview = await aboutPreview(site, await searchParams)
  const { locale: lang } = site
  const s = preview?.s ?? site.s
  const photo = (preview ? preview.photo : site.images.aboutPhoto) ?? '/tw/jason-lecture.jpg' // the admin's choice, else the original photo
  /* Only for a signed-in editor: `edit` shows one section inside the page editor; `k` marks which text is which. */
  const edit = preview?.edit ?? null
  const k = (key: string) => (edit ? { 'data-k': key } : {})
  const show = (id: string) => !edit || edit === id
  const p = s.pages.about
  const sections = p.sections as { n: string; h: string; ps: string[] }[]
  return (
    <Page lang={lang} s={s} page="about" ask={p.cta}>
      {edit && <PreviewBridge />}
      {preview && !edit && <PreviewBanner drafts={preview.drafts} />}
      {show('top') && <section id="about" className="circle">
        <Deco set="a" />
        <div className="wrap">
          <div className="eyebrow reveal" {...k('pages.about.eyebrow')}>{p.eyebrow}</div>
          <h2 className="reveal abt-h" {...k('pages.about.title')}>{p.title}</h2>
          <p className="lede reveal" style={{ marginTop: 26 }} {...k('pages.about.lede')}>{p.lede}</p>
        </div>
      </section>}

      {sections.map((sec, si) => show(`s${si + 1}`) && (
        <section className="abt" key={si} id={preview ? `s${si + 1}` : undefined}>
          <div className="wrap abt-grid">
            <div className="abt-side reveal">
              <span className="n">{sec.n}</span>
              <h3 {...k(`pages.about.sections.${si}.h`)}>{sec.h}</h3>
            </div>
            <AboutMark i={si + 1} />
            <div className="abt-body reveal">
              {si === FOUNDER_INDEX && (
                <figure className="abt-thumb">
                  <button type="button" className="abt-thumb-btn" data-lb aria-label={p.photoZoom}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo} width={200} alt={p.photoAlt} {...k('photo')} loading="lazy" decoding="async" />
                    <span className="abt-thumb-cue" aria-hidden="true"></span>
                  </button>
                  <figcaption {...k('pages.about.photoCap')}>{p.photoCap}</figcaption>
                </figure>
              )}
              {sec.ps.map((para, pi) => (
                <p key={pi} {...k(`pages.about.sections.${si}.ps.${pi}`)} style={{ '--pi': pi } as React.CSSProperties}>{para}</p>
              ))}
            </div>
          </div>
        </section>
      ))}

      {edit === 'end' && (
        <section id="about"><div className="wrap"><h2 {...k('pages.about.cta')}>{p.cta}</h2></div></section>
      )}

      <dialog id="photoLb" className="lb" aria-label={p.photoZoom}>
        <form method="dialog"><button className="lb-x" aria-label={p.photoClose}>&#215;</button></form>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={p.photoAlt} />
        <p className="lb-cap">{p.photoCap}</p>
      </dialog>
    </Page>
  )
}
