import type { Metadata } from 'next'

import { getWork, requireSite } from '@/tw/data'
import { Hero, How, Stations, Who, Why, WhyTool, WorkGrid, Voices } from '@/tw/home'
import { Break, Page } from '@/tw/ui'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { s } = await requireSite((await params).locale)
  return { title: s.siteTitle, description: s.siteDescription }
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const { s, locale: lang } = await requireSite(locale)
  const work = await getWork(lang)
  return (
    <Page lang={lang} s={s}>
      <Hero lang={lang} s={s} />
      <Why lang={lang} s={s} />
      <Break />
      <How s={s} />
      <Break />
      <Stations lang={lang} s={s} />
      <WorkGrid lang={lang} s={s} work={work} />
      {s.voices.show === 'on' && (
        <>
          <Break />
          <Voices s={s} />
        </>
      )}
      <Break mode="ask" />
      <WhyTool lang={lang} s={s} />
      <Break />
      <Who s={s} />
    </Page>
  )
}
