import { RichText } from '@payloadcms/richtext-lexical/react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getTools, requireSite } from '@/tw/data'
import { Deco, MoreLink, Page } from '@/tw/ui'

type P = { params: Promise<{ locale: string; slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params
  const { locale: lang } = await requireSite(locale)
  const t = (await getTools(lang)).find((x) => x.slug === slug)
  return t ? { title: `${t.title} — BOOM`, description: t.summary } : {}
}

export default async function Tool({ params }: P) {
  const { locale, slug } = await params
  const { s, locale: lang } = await requireSite(locale)
  const p = s.pages.tools
  const t = (await getTools(lang)).find((x) => x.slug === slug)
  if (!t) notFound()
  return (
    <Page lang={lang} s={s} page="tools">
      <section id="tools" className="circle">
        <Deco set="e" />
        <div className="wrap">
          <div className="eyebrow reveal">{p.eyebrow}</div>
          {t.kicker && <p className="tool-k reveal" style={{ marginTop: 18 }}>{t.kicker}</p>}
          <h2 className="reveal">{t.title}</h2>
          <p className="lede reveal" style={{ marginTop: 24 }}>{t.summary}</p>
          {t.pending && <p className="stub-note reveal">{p.wipLong}</p>}
          <article className="prose reveal">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {t.body ? <RichText data={t.body as any} /> : null}
          </article>
          <MoreLink lang={lang} label={p.back} href="/tools/" cls="reveal" />
        </div>
      </section>
    </Page>
  )
}
